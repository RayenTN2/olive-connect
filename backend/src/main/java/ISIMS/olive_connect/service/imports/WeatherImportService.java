package ISIMS.olive_connect.service.imports;

import ISIMS.olive_connect.entity.ImportDataType;
import ISIMS.olive_connect.entity.ImportRun;
import ISIMS.olive_connect.entity.Orchard;
import ISIMS.olive_connect.entity.WeatherForecast;
import ISIMS.olive_connect.repository.OrchardRepository;
import ISIMS.olive_connect.repository.WeatherForecastRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientResponseException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;
import java.util.function.Function;
import java.util.stream.Collectors;

// Loads the 7-day forecast of every orchard. Information for planners only: no tour rule reads it.
@Service
public class WeatherImportService {

    public static final String OPEN_METEO = "Open-Meteo";
    static final int DAYS = 7;
    static final int BATCH = 50; // orchards per Open-Meteo call
    static final int MAX_FILE_ROWS = 5000;

    // WMO codes Open-Meteo documents
    static final Set<Integer> WEATHER_CODES = Set.of(0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67,
            71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99);

    // A file row: the same fields GET /api/weather answers
    public record FileRow(String orchardId, String day, Double temperatureMaxC, Double temperatureMinC,
                          Double precipitationMm, Double windMaxKmh, Integer weatherCode) {}

    private record Checked(Orchard orchard, OpenMeteoClient.Day day) {}

    private static final Logger log = LoggerFactory.getLogger(WeatherImportService.class);

    private final ImportService imports;
    private final OpenMeteoClient client;
    private final OrchardRepository orchards;
    private final WeatherForecastRepository forecasts;
    private final Executor worker;

    @Autowired
    public WeatherImportService(ImportService imports, OpenMeteoClient client, OrchardRepository orchards,
                                WeatherForecastRepository forecasts) {
        this(imports, client, orchards, forecasts, Executors.newSingleThreadExecutor(task -> {
            Thread thread = new Thread(task, "weather-import");
            thread.setDaemon(true);
            return thread;
        }));
    }

    // Tests pass Runnable::run to stay on their own thread
    WeatherImportService(ImportService imports, OpenMeteoClient client, OrchardRepository orchards,
                         WeatherForecastRepository forecasts, Executor worker) {
        this.imports = imports;
        this.client = client;
        this.orchards = orchards;
        this.forecasts = forecasts;
        this.worker = worker;
    }

    // The schedule and the Admin's button: answers at once with the pending run, the work goes on in the background
    public ImportRun start(String triggeredBy) {
        ImportRun run = imports.open(ImportDataType.WEATHER, OPEN_METEO, triggeredBy);
        worker.execute(() -> fetch(run));
        return run;
    }

    void fetch(ImportRun run) {
        imports.begin(run);
        try {
            List<Orchard> placed = new ArrayList<>();
            for (Orchard orchard : orchards.findAll()) {
                if (orchard.getLocation() == null) ImportService.reject(run, orchard.getName(), "Ce verger n’a pas de position sur la carte.");
                else placed.add(orchard);
            }
            // Everything is fetched before anything is saved: a failed call leaves the previous forecasts whole
            List<Checked> valid = new ArrayList<>();
            for (int start = 0; start < placed.size(); start += BATCH) {
                List<Orchard> batch = placed.subList(start, Math.min(start + BATCH, placed.size()));
                List<List<OpenMeteoClient.Day>> answer = client.forecast(batch.stream()
                        .map(orchard -> new OpenMeteoClient.Place(orchard.getLocation().getY(), orchard.getLocation().getX()))
                        .toList(), DAYS);
                for (int i = 0; i < batch.size(); i++) {
                    Orchard orchard = batch.get(i);
                    List<OpenMeteoClient.Day> days = answer.get(i);
                    if (days.size() != DAYS) ImportService.reject(run, orchard.getName(), "Open-Meteo a donné " + days.size() + " jours au lieu de " + DAYS + ".");
                    for (OpenMeteoClient.Day day : days) {
                        String problem = problem(day);
                        if (problem == null) valid.add(new Checked(orchard, day));
                        else ImportService.reject(run, orchard.getName() + " · " + day.day(), problem);
                    }
                }
            }
            valid.forEach(item -> save(item.orchard().getId(), item.day(), run.getId()));
            imports.complete(run, valid.size());
        } catch (RuntimeException ex) {
            log.warn("Weather import failed: {}", ex.toString());
            imports.fail(run, explain(ex));
        }
    }

    // The fallback without internet: rows the Admin uploads, checked the same way, saved at once
    public ImportRun importFile(String fileName, List<FileRow> rows, String adminEmail) {
        if (rows == null || rows.isEmpty()) throw new IllegalArgumentException("Le fichier ne contient aucune prévision.");
        if (rows.size() > MAX_FILE_ROWS) throw new IllegalArgumentException("Le fichier dépasse " + MAX_FILE_ROWS + " lignes.");
        String source = fileName == null || fileName.isBlank() ? "Fichier" : fileName.trim();
        ImportRun run = imports.begin(imports.open(ImportDataType.WEATHER, source, adminEmail));
        try {
            Map<String, Orchard> byId = orchards.findAll().stream().collect(Collectors.toMap(Orchard::getId, Function.identity()));
            int imported = 0;
            for (int i = 0; i < rows.size(); i++) {
                FileRow row = rows.get(i);
                Orchard orchard = row == null ? null : byId.get(row.orchardId());
                String item = "Ligne " + (i + 1) + (orchard == null ? "" : " · " + orchard.getName());
                if (orchard == null) {
                    ImportService.reject(run, item, "Verger inconnu : " + (row == null ? "ligne vide" : row.orchardId()) + ".");
                    continue;
                }
                OpenMeteoClient.Day day = new OpenMeteoClient.Day(row.day(), row.temperatureMaxC(), row.temperatureMinC(),
                        row.precipitationMm(), row.windMaxKmh(), row.weatherCode());
                String problem = problem(day);
                if (problem != null) {
                    ImportService.reject(run, item, problem);
                    continue;
                }
                save(orchard.getId(), day, run.getId());
                imported++;
            }
            return imports.complete(run, imported);
        } catch (RuntimeException ex) {
            log.warn("Weather file import failed: {}", ex.toString());
            return imports.fail(run, "L’import du fichier a échoué : " + ex.getMessage());
        }
    }

    // null when the day can be kept, otherwise why not (French, shown to the Admin)
    static String problem(OpenMeteoClient.Day day) {
        try {
            if (day.day() == null) return "Date manquante.";
            LocalDate.parse(day.day());
        } catch (DateTimeParseException ex) {
            return "Date illisible : " + day.day() + ".";
        }
        if (day.temperatureMaxC() == null || day.temperatureMinC() == null || day.precipitationMm() == null
                || day.windMaxKmh() == null || day.weatherCode() == null) return "Valeur manquante.";
        if (outside(day.temperatureMaxC(), -20, 60) || outside(day.temperatureMinC(), -20, 60)) return "Température impossible (entre −20 et 60 °C attendue).";
        if (day.temperatureMinC() > day.temperatureMaxC()) return "La température minimale dépasse la maximale.";
        if (outside(day.precipitationMm(), 0, 500)) return "Pluie impossible (entre 0 et 500 mm attendue).";
        if (outside(day.windMaxKmh(), 0, 250)) return "Vent impossible (entre 0 et 250 km/h attendu).";
        if (!WEATHER_CODES.contains(day.weatherCode())) return "Code météo inconnu : " + day.weatherCode() + ".";
        return null;
    }

    private static boolean outside(double value, double min, double max) {
        return !(value >= min && value <= max); // NaN is outside too
    }

    // A newer forecast replaces the older one for the same orchard and day
    private void save(String orchardId, OpenMeteoClient.Day day, String runId) {
        WeatherForecast forecast = forecasts.findByOrchardIdAndDay(orchardId, day.day()).orElseGet(WeatherForecast::new);
        forecast.setOrchardId(orchardId);
        forecast.setDay(day.day());
        forecast.setTemperatureMaxC(day.temperatureMaxC());
        forecast.setTemperatureMinC(day.temperatureMinC());
        forecast.setPrecipitationMm(day.precipitationMm());
        forecast.setWindMaxKmh(day.windMaxKmh());
        forecast.setWeatherCode(day.weatherCode());
        forecast.setFetchedAt(Instant.now());
        forecast.setImportRunId(runId);
        forecasts.save(forecast);
    }

    private static String explain(RuntimeException ex) {
        if (ex instanceof ResourceAccessException) return "Open-Meteo ne répond pas : vérifiez la connexion internet du serveur. Les prévisions précédentes sont gardées.";
        if (ex instanceof RestClientResponseException response) return "Open-Meteo a refusé la demande (code " + response.getStatusCode().value() + "). Les prévisions précédentes sont gardées.";
        return "Réponse d’Open-Meteo inattendue (" + ex.getMessage() + "). Les prévisions précédentes sont gardées.";
    }
}
