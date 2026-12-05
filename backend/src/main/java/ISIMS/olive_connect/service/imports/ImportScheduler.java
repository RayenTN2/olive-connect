package ISIMS.olive_connect.service.imports;

import ISIMS.olive_connect.entity.ImportRun;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

// Periodic loading (BR9). olive.imports.enabled=false turns it off; the Admin's button still works.
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "olive.imports.enabled", havingValue = "true", matchIfMissing = true)
public class ImportScheduler {

    private static final Logger log = LoggerFactory.getLogger(ImportScheduler.class);

    private final WeatherImportService weather;
    private final SensorImportService sensors;

    public ImportScheduler(WeatherImportService weather, SensorImportService sensors) {
        this.weather = weather;
        this.sensors = sensors;
    }

    // A minute after startup, then 6 hours after each run
    @Scheduled(initialDelayString = "${olive.imports.weather-first-delay:PT1M}", fixedDelayString = "${olive.imports.weather-every:PT6H}")
    public void weather() {
        try {
            weather.start(ImportRun.AUTOMATIC);
        } catch (IllegalStateException ignored) {
            // the Admin's run is still going: this turn is skipped
        }
    }

    // The sensor inbox, every 15 minutes
    @Scheduled(initialDelayString = "${olive.imports.sensor-first-delay:PT1M}", fixedDelayString = "${olive.imports.sensor-every:PT15M}")
    public void sensors() {
        try {
            sensors.scanInbox(ImportRun.AUTOMATIC);
        } catch (IllegalStateException ignored) {
            // an upload is being imported: the files wait for the next turn
        } catch (RuntimeException ex) {
            log.error("Sensor inbox could not be read: {}", ex.toString());
        }
    }
}
