package ISIMS.olive_connect.service.imports;

import ISIMS.olive_connect.entity.ImportDataType;
import ISIMS.olive_connect.entity.ImportRun;
import ISIMS.olive_connect.entity.ImportStatus;
import ISIMS.olive_connect.entity.MaturityLevel;
import ISIMS.olive_connect.entity.MaturityReport;
import ISIMS.olive_connect.entity.Orchard;
import ISIMS.olive_connect.entity.ReportSource;
import ISIMS.olive_connect.repository.MaturityReportRepository;
import ISIMS.olive_connect.repository.OrchardRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

// Maturity readings from (simulated) field sensors, as JSON or CSV files (BR9).
// A valid reading is a maturity report like a farmer's, marked SENSOR; the orchard then takes its newest level, whatever the source.
@Service
public class SensorImportService {

    public static final List<String> COLUMNS = List.of("sensorId", "orchardId", "measuredAt", "maturityLevel");
    static final int MAX_READINGS = 5000;
    private static final Duration CLOCK_TOLERANCE = Duration.ofMinutes(5); // a sensor's clock a little ahead is not "the future"
    private static final ZoneId TUNIS = ZoneId.of("Africa/Tunis");
    private static final DateTimeFormatter STAMP = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss").withZone(TUNIS);
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final Logger log = LoggerFactory.getLogger(SensorImportService.class);

    record Reading(String label, String sensorId, String orchardId, String measuredAt, String maturityLevel) {}

    private final ImportService imports;
    private final OrchardRepository orchards;
    private final MaturityReportRepository reports;
    private final Path inbox;
    private final Path done;
    private final Path failed;

    public SensorImportService(ImportService imports, OrchardRepository orchards, MaturityReportRepository reports,
                               @Value("${olive.imports.sensor-inbox:imports/inbox/maturity}") String inbox,
                               @Value("${olive.imports.sensor-done:imports/done}") String done,
                               @Value("${olive.imports.sensor-failed:imports/failed}") String failed) {
        this.imports = imports;
        this.orchards = orchards;
        this.reports = reports;
        this.inbox = Path.of(inbox);
        this.done = Path.of(done);
        this.failed = Path.of(failed);
    }

    // The Admin's upload
    public ImportRun importFile(String name, String content, String adminEmail) {
        if (content == null || content.isBlank()) throw new IllegalArgumentException("Le fichier est vide.");
        String source = name == null || name.isBlank() ? "Fichier" : name.trim();
        return process(imports.open(ImportDataType.MATURITY_SENSORS, source, adminEmail), content);
    }

    // The schedule and the Admin's button: every .json or .csv file dropped in the inbox, oldest name first,
    // then moved to done/ (or failed/ when the whole file was unusable) so it is never read twice
    public synchronized List<ImportRun> scanInbox(String triggeredBy) {
        List<Path> files;
        try {
            Files.createDirectories(inbox);
            try (Stream<Path> listed = Files.list(inbox)) {
                files = listed.filter(Files::isRegularFile)
                        .filter(file -> file.getFileName().toString().toLowerCase(Locale.ROOT).matches(".*\\.(json|csv)"))
                        .sorted().toList();
            }
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
        List<ImportRun> runs = new ArrayList<>();
        for (Path file : files) {
            String name = file.getFileName().toString();
            ImportRun run = imports.open(ImportDataType.MATURITY_SENSORS, name, triggeredBy);
            try {
                run = process(run, Files.readString(file, StandardCharsets.UTF_8));
            } catch (IOException ex) {
                imports.begin(run);
                run = imports.fail(run, "Fichier illisible (il doit être enregistré en UTF-8).");
            }
            move(file, run.getStatus() == ImportStatus.FAILED ? failed : done);
            runs.add(run);
        }
        return runs;
    }

    private void move(Path file, Path folder) {
        try {
            Files.createDirectories(folder);
            Files.move(file, folder.resolve(STAMP.format(Instant.now()) + "_" + file.getFileName()), StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException ex) {
            log.error("Could not move imported file {}: {}", file, ex.toString());
        }
    }

    ImportRun process(ImportRun run, String content) {
        imports.begin(run);
        List<Reading> readings;
        try {
            readings = parse(run.getSource(), content);
        } catch (IllegalArgumentException ex) {
            return imports.fail(run, ex.getMessage());
        }
        try {
            Map<String, Orchard> byId = orchards.findAll().stream().collect(Collectors.toMap(Orchard::getId, Function.identity()));
            Instant latestAllowed = Instant.now().plus(CLOCK_TOLERANCE);
            Set<String> seen = new HashSet<>();
            Set<String> touched = new LinkedHashSet<>();
            int imported = 0;
            for (Reading reading : readings) {
                Orchard orchard = reading.orchardId() == null ? null : byId.get(reading.orchardId());
                String item = reading.label() + (orchard == null ? "" : " · " + orchard.getName());
                Instant measuredAt = instant(reading.measuredAt());
                MaturityLevel level = level(reading.maturityLevel());
                String problem;
                if (blank(reading.sensorId())) problem = "Identifiant du capteur manquant.";
                else if (orchard == null) problem = "Verger inconnu : " + (blank(reading.orchardId()) ? "vide" : reading.orchardId()) + ".";
                else if (measuredAt == null) problem = "Date de mesure illisible : " + (blank(reading.measuredAt()) ? "vide" : reading.measuredAt()) + " (exemple attendu : 2026-12-04T08:00:00Z).";
                else if (measuredAt.isAfter(latestAllowed)) problem = "La date de mesure est dans le futur.";
                else if (level == null) problem = "Niveau de maturité inconnu : " + (blank(reading.maturityLevel()) ? "vide" : reading.maturityLevel()) + " (GREEN, VERAISON, OPTIMAL ou OVERRIPE attendu).";
                else if (!seen.add(reading.sensorId().trim() + "|" + orchard.getId() + "|" + measuredAt)
                        || reports.existsBySensorIdAndOrchardIdAndReportedAt(reading.sensorId().trim(), orchard.getId(), measuredAt)) problem = "Mesure déjà importée.";
                else problem = null;
                if (problem != null) {
                    ImportService.reject(run, item, problem);
                    continue;
                }
                MaturityReport report = new MaturityReport();
                report.setOrchardId(orchard.getId());
                report.setOrchardName(orchard.getName());
                report.setFarmerId(orchard.getFarmerId()); // the farmer sees it in their history
                report.setMaturityLevel(level);
                report.setReportedAt(measuredAt);
                report.setSource(ReportSource.SENSOR);
                report.setSensorId(reading.sensorId().trim());
                reports.save(report);
                touched.add(orchard.getId());
                imported++;
            }
            // The newest report wins: an old reading loaded late doesn't overwrite a newer one, farmer's or sensor's
            for (String orchardId : touched) {
                Orchard orchard = byId.get(orchardId);
                reports.findFirstByOrchardIdOrderByReportedAtDesc(orchardId)
                        .filter(newest -> newest.getMaturityLevel() != orchard.getCurrentMaturity())
                        .ifPresent(newest -> {
                            orchard.setCurrentMaturity(newest.getMaturityLevel());
                            orchard.setUpdatedAt(Instant.now());
                            orchards.save(orchard);
                        });
            }
            return imports.complete(run, imported);
        } catch (RuntimeException ex) {
            log.warn("Sensor import failed: {}", ex.toString());
            return imports.fail(run, "L’import s’est arrêté en cours de route : " + ex.getMessage());
        }
    }

    // A file the import can't read at all throws, with the reason in French
    static List<Reading> parse(String name, String content) {
        String text = content.startsWith("﻿") ? content.substring(1) : content; // Excel's UTF-8 mark
        String lower = name == null ? "" : name.toLowerCase(Locale.ROOT);
        boolean json = lower.endsWith(".json") || (!lower.endsWith(".csv") && text.stripLeading().startsWith("["));
        List<Reading> readings = json ? parseJson(text) : parseCsv(text);
        if (readings.isEmpty()) throw new IllegalArgumentException("Le fichier ne contient aucune mesure.");
        if (readings.size() > MAX_READINGS) throw new IllegalArgumentException("Le fichier dépasse " + MAX_READINGS + " mesures.");
        return readings;
    }

    private static List<Reading> parseJson(String text) {
        JsonNode root;
        try {
            root = JSON.readTree(text);
        } catch (JacksonException ex) {
            throw new IllegalArgumentException("Ce fichier n’est pas un JSON lisible.");
        }
        if (root == null || !root.isArray()) throw new IllegalArgumentException("Le fichier JSON doit contenir une liste de mesures : [ { \"sensorId\": …, \"orchardId\": …, \"measuredAt\": …, \"maturityLevel\": … } ].");
        List<Reading> readings = new ArrayList<>();
        for (int i = 0; i < root.size(); i++) {
            JsonNode node = root.get(i);
            readings.add(new Reading("Mesure " + (i + 1), field(node, "sensorId"), field(node, "orchardId"), field(node, "measuredAt"), field(node, "maturityLevel")));
        }
        return readings;
    }

    private static String field(JsonNode node, String name) {
        JsonNode value = node == null ? null : node.get(name);
        return value == null || value.isNull() || value.isContainer() ? null : value.asString();
    }

    // shortcut: no quoted values (none of the 4 columns needs a comma); use a CSV library if free text is ever added
    private static List<Reading> parseCsv(String text) {
        List<String> lines = text.lines().toList();
        int head = 0;
        while (head < lines.size() && lines.get(head).isBlank()) head++;
        if (head == lines.size()) throw new IllegalArgumentException("Le fichier ne contient aucune mesure.");
        String separator = lines.get(head).contains(";") ? ";" : ","; // French Excel writes ";"
        List<String> header = Arrays.stream(lines.get(head).split(separator, -1)).map(h -> h.trim().toLowerCase(Locale.ROOT)).toList();
        Map<String, Integer> position = new HashMap<>();
        for (String column : COLUMNS) {
            int index = header.indexOf(column.toLowerCase(Locale.ROOT));
            if (index < 0) throw new IllegalArgumentException("Colonne « " + column + " » absente. La première ligne doit être : " + String.join(separator, COLUMNS) + ".");
            position.put(column, index);
        }
        List<Reading> readings = new ArrayList<>();
        for (int i = head + 1; i < lines.size(); i++) {
            if (lines.get(i).isBlank()) continue;
            String[] cells = lines.get(i).split(separator, -1);
            Function<String, String> cell = column -> position.get(column) < cells.length ? cells[position.get(column)].trim() : null;
            readings.add(new Reading("Ligne " + (i + 1), cell.apply("sensorId"), cell.apply("orchardId"), cell.apply("measuredAt"), cell.apply("maturityLevel")));
        }
        return readings;
    }

    // Accepts 2026-12-04T08:00:00Z, an offset, or a time without zone (Tunis time)
    static Instant instant(String text) {
        if (blank(text)) return null;
        String value = text.trim();
        try { return Instant.parse(value); } catch (DateTimeParseException ignored) { }
        try { return OffsetDateTime.parse(value).toInstant(); } catch (DateTimeParseException ignored) { }
        try { return LocalDateTime.parse(value).atZone(TUNIS).toInstant(); } catch (DateTimeParseException ignored) { }
        return null;
    }

    static MaturityLevel level(String text) {
        if (blank(text)) return null;
        try {
            return MaturityLevel.valueOf(text.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private static boolean blank(String text) {
        return text == null || text.isBlank();
    }
}
