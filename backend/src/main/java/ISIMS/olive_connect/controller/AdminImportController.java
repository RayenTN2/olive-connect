package ISIMS.olive_connect.controller;

import ISIMS.olive_connect.entity.ImportRun;
import ISIMS.olive_connect.service.imports.ImportService;
import ISIMS.olive_connect.service.imports.SensorImportService;
import ISIMS.olive_connect.service.imports.WeatherImportService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// #55: the Admin follows external data imports and can start one
@RestController
@RequestMapping("/api/admin/imports")
@PreAuthorize("hasRole('ADMIN')")
public class AdminImportController {

    private final ImportService imports;
    private final WeatherImportService weather;
    private final SensorImportService sensors;

    public record SensorFile(String name, String content) {}

    public AdminImportController(ImportService imports, WeatherImportService weather, SensorImportService sensors) {
        this.imports = imports;
        this.weather = weather;
        this.sensors = sensors;
    }

    @GetMapping
    public List<ImportRun> history() {
        return imports.history();
    }

    @GetMapping("/{id}")
    public ImportRun get(@PathVariable String id) {
        return imports.get(id);
    }

    // Answers at once: the run is pending and the history shows how it goes
    @PostMapping("/weather/run")
    public ResponseEntity<ImportRun> runWeather(Authentication authentication) {
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(weather.start(authentication.getName()));
    }

    // Without internet: the same fields GET /api/weather answers, one row per orchard and day
    @PostMapping("/weather/file")
    public ImportRun importWeatherFile(@RequestParam(required = false) String name,
                                       @RequestBody List<WeatherImportService.FileRow> rows,
                                       Authentication authentication) {
        return weather.importFile(name, rows, authentication.getName());
    }

    // Reads the files waiting in the sensor inbox now, instead of at the next scheduled turn. Empty: nothing was waiting.
    @PostMapping("/maturity/run")
    public List<ImportRun> runSensors(Authentication authentication) {
        return sensors.scanInbox(authentication.getName());
    }

    // A sensor file the Admin uploads: the file's text, JSON or CSV
    @PostMapping("/maturity/file")
    public ImportRun importSensorFile(@RequestBody SensorFile file, Authentication authentication) {
        return sensors.importFile(file.name(), file.content(), authentication.getName());
    }
}
