package ISIMS.olive_connect.dto;

import java.time.Instant;

// One day at a mill. availableKg null = the mill gave no figure, tours use maximumKg.
// bookedKg above the limit means tours already planned need more room than the mill now has.
public class MillCapacityDayResponse {

    private String day;
    private double maximumKg;
    private Double availableKg;
    private double bookedKg;
    private Instant updatedAt;

    public MillCapacityDayResponse(String day, double maximumKg, Double availableKg, double bookedKg, Instant updatedAt) {
        this.day = day;
        this.maximumKg = maximumKg;
        this.availableKg = availableKg;
        this.bookedKg = bookedKg;
        this.updatedAt = updatedAt;
    }

    public String getDay() { return day; }
    public double getMaximumKg() { return maximumKg; }
    public Double getAvailableKg() { return availableKg; }
    public double getBookedKg() { return bookedKg; }
    public Instant getUpdatedAt() { return updatedAt; }
}
