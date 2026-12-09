package ISIMS.olive_connect.entity;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

// One orchard's forecast for one day (Tunis day). A newer import replaces it. Information only: no rule reads it.
@Document(collection = "weather_forecasts")
@CompoundIndexes({
        @CompoundIndex(name = "orchardId_1_day_1", def = "{'orchardId': 1, 'day': 1}", unique = true)
})
public class WeatherForecast {

    @Id
    private String id;

    private String orchardId;
    private String day; // yyyy-MM-dd, like MillCapacity
    private double temperatureMaxC;
    private double temperatureMinC;
    private double precipitationMm;
    private double windMaxKmh;
    private int weatherCode; // WMO code
    private Instant fetchedAt;
    private String importRunId;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getOrchardId() { return orchardId; }
    public void setOrchardId(String orchardId) { this.orchardId = orchardId; }

    public String getDay() { return day; }
    public void setDay(String day) { this.day = day; }

    public double getTemperatureMaxC() { return temperatureMaxC; }
    public void setTemperatureMaxC(double temperatureMaxC) { this.temperatureMaxC = temperatureMaxC; }

    public double getTemperatureMinC() { return temperatureMinC; }
    public void setTemperatureMinC(double temperatureMinC) { this.temperatureMinC = temperatureMinC; }

    public double getPrecipitationMm() { return precipitationMm; }
    public void setPrecipitationMm(double precipitationMm) { this.precipitationMm = precipitationMm; }

    public double getWindMaxKmh() { return windMaxKmh; }
    public void setWindMaxKmh(double windMaxKmh) { this.windMaxKmh = windMaxKmh; }

    public int getWeatherCode() { return weatherCode; }
    public void setWeatherCode(int weatherCode) { this.weatherCode = weatherCode; }

    public Instant getFetchedAt() { return fetchedAt; }
    public void setFetchedAt(Instant fetchedAt) { this.fetchedAt = fetchedAt; }

    public String getImportRunId() { return importRunId; }
    public void setImportRunId(String importRunId) { this.importRunId = importRunId; }
}
