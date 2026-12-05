package ISIMS.olive_connect.service.imports;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClientResponseException;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

// A local server plays Open-Meteo: no test needs the internet
class OpenMeteoClientTest {

    private static final String ONE = """
            {"latitude":34.75,"longitude":10.75,"daily":{"time":["2026-12-04","2026-12-05"],
             "temperature_2m_max":[18.2,16.0],"temperature_2m_min":[9.1,null],"precipitation_sum":[0.0,12.4],
             "wind_speed_10m_max":[20.5,41.0],"weather_code":[1,63]}}
            """;

    private HttpServer server;
    private volatile String query;

    @BeforeEach
    void setUp() throws IOException {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.start();
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    private List<List<OpenMeteoClient.Day>> answer(int status, String body, int places) {
        server.createContext("/", exchange -> {
            query = exchange.getRequestURI().getQuery();
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        OpenMeteoClient client = new OpenMeteoClient("http://localhost:" + server.getAddress().getPort(), Duration.ofSeconds(2), Duration.ofSeconds(2));
        List<OpenMeteoClient.Place> asked = List.of(new OpenMeteoClient.Place(34.742, 10.7615), new OpenMeteoClient.Place(36.8, 10.18)).subList(0, places);
        return client.forecast(asked, 7);
    }

    @Test
    void onePlace_isReadDayByDay_andAMissingValueStaysEmpty() {
        List<List<OpenMeteoClient.Day>> result = answer(200, ONE, 1);

        assertEquals(1, result.size());
        assertEquals(new OpenMeteoClient.Day("2026-12-04", 18.2, 9.1, 0.0, 20.5, 1), result.get(0).get(0));
        assertNull(result.get(0).get(1).temperatureMinC());
        assertEquals(63, result.get(0).get(1).weatherCode());
        assertTrue(query.contains("latitude=34.7420&longitude=10.7615"), query);
        assertTrue(query.contains("timezone=Africa/Tunis") && query.contains("forecast_days=7"), query);
    }

    @Test
    void severalPlaces_comeBackAsAList_inTheSameOrder() {
        List<List<OpenMeteoClient.Day>> result = answer(200, "[" + ONE + "," + ONE.replace("18.2", "21.0") + "]", 2);

        assertEquals(21.0, result.get(1).get(0).temperatureMaxC());
        assertTrue(query.contains("latitude=34.7420,36.8000"), query);
    }

    @Test
    void aMissingPlace_failsTheWholeAnswer() {
        assertThrows(IllegalStateException.class, () -> answer(200, "[" + ONE + "]", 2));
    }

    @Test
    void aRefusal_isRaised() {
        assertThrows(RestClientResponseException.class, () -> answer(400, "{\"error\":true,\"reason\":\"bad\"}", 1));
    }
}
