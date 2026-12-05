package ISIMS.olive_connect.service.imports;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

// Daily forecasts from Open-Meteo (free, no key for non-commercial use, data under CC BY 4.0)
@Component
public class OpenMeteoClient {

    public record Place(double latitude, double longitude) {}

    // A value Open-Meteo left empty stays null: the import rejects that day
    public record Day(String day, Double temperatureMaxC, Double temperatureMinC, Double precipitationMm, Double windMaxKmh, Integer weatherCode) {}

    private static final String DAILY = "temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,weather_code";

    private final RestClient restClient;
    private final String baseUrl;

    @Autowired
    public OpenMeteoClient(@Value("${olive.imports.open-meteo-url:https://api.open-meteo.com}") String baseUrl) {
        this(baseUrl, Duration.ofSeconds(5), Duration.ofSeconds(20));
    }

    // Package-visible so tests don't wait for the real timeouts
    OpenMeteoClient(String baseUrl, Duration connectTimeout, Duration readTimeout) {
        this.baseUrl = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(connectTimeout).build());
        requestFactory.setReadTimeout(readTimeout);
        this.restClient = RestClient.builder().requestFactory(requestFactory).build();
    }

    // One list of days per place, in the same order. Throws when Open-Meteo can't be reached or answers badly.
    public List<List<Day>> forecast(List<Place> places, int days) {
        String url = baseUrl + "/v1/forecast?latitude=" + join(places, true) + "&longitude=" + join(places, false)
                + "&daily=" + DAILY + "&timezone=Africa/Tunis&forecast_days=" + days;
        JsonNode root = restClient.get().uri(url).retrieve().body(JsonNode.class);
        if (root == null) throw new IllegalStateException("réponse vide");

        // One place: an object. Several: a list of objects.
        List<JsonNode> locations = new ArrayList<>();
        if (root.isArray()) root.forEach(locations::add);
        else locations.add(root);
        if (locations.size() != places.size()) {
            throw new IllegalStateException(locations.size() + " lieux reçus pour " + places.size() + " demandés");
        }
        return locations.stream().map(OpenMeteoClient::days).toList();
    }

    private static List<Day> days(JsonNode location) {
        JsonNode daily = location.path("daily");
        JsonNode time = daily.path("time");
        if (!time.isArray()) throw new IllegalStateException("prévisions journalières absentes");
        List<Day> result = new ArrayList<>();
        for (int i = 0; i < time.size(); i++) {
            Double code = number(daily, "weather_code", i);
            result.add(new Day(time.get(i).asString(),
                    number(daily, "temperature_2m_max", i), number(daily, "temperature_2m_min", i),
                    number(daily, "precipitation_sum", i), number(daily, "wind_speed_10m_max", i),
                    code == null ? null : code.intValue()));
        }
        return result;
    }

    private static Double number(JsonNode daily, String name, int index) {
        JsonNode value = daily.path(name).path(index);
        return value.isNumber() ? value.asDouble() : null;
    }

    private static String join(List<Place> places, boolean latitude) {
        return places.stream()
                .map(place -> String.format(Locale.US, "%.4f", latitude ? place.latitude() : place.longitude()))
                .collect(Collectors.joining(","));
    }
}
