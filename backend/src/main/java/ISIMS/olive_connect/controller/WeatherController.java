package ISIMS.olive_connect.controller;

import ISIMS.olive_connect.entity.WeatherForecast;
import ISIMS.olive_connect.repository.WeatherForecastRepository;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;

// Forecasts for planners, one row per orchard and day. Information only.
@RestController
@RequestMapping("/api/weather")
@PreAuthorize("hasAnyRole('COLLECTION_MANAGER', 'ADMIN')")
public class WeatherController {

    private static final ZoneId TUNIS = ZoneId.of("Africa/Tunis");

    private final WeatherForecastRepository forecasts;

    public WeatherController(WeatherForecastRepository forecasts) {
        this.forecasts = forecasts;
    }

    // Default: today and the 6 next days (Tunis)
    @GetMapping
    public List<WeatherForecast> forecasts(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate start = from != null ? from : LocalDate.now(TUNIS);
        LocalDate end = to != null ? to : start.plusDays(6);
        if (end.isBefore(start) || ChronoUnit.DAYS.between(start, end) > 31) {
            throw new IllegalArgumentException("Choose a period of 1 to 32 days.");
        }
        return forecasts.findDays(start.toString(), end.toString());
    }
}
