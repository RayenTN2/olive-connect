package ISIMS.olive_connect.entity;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

// What a mill can still take from the cooperative on one day (story #48), set by its mill manager.
// Never above the mill's maximum (OilMill.dailyCapacityKg); without one, tours use that maximum.
@Document(collection = "mill_capacities")
@CompoundIndexes({
        @CompoundIndex(name = "oilMillId_1_day_1", def = "{'oilMillId': 1, 'day': 1}", unique = true)
})
public class MillCapacity {

    @Id
    private String id;
    private String oilMillId;
    private String day; // Tunis date, "2026-12-03": sorts and compares as text
    private double availableKg;
    private Instant updatedAt;
    private String updatedBy; // user id

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getOilMillId() { return oilMillId; }
    public void setOilMillId(String oilMillId) { this.oilMillId = oilMillId; }
    public String getDay() { return day; }
    public void setDay(String day) { this.day = day; }
    public double getAvailableKg() { return availableKg; }
    public void setAvailableKg(double availableKg) { this.availableKg = availableKg; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
    public String getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(String updatedBy) { this.updatedBy = updatedBy; }
}
