package ISIMS.olive_connect.entity;

import java.time.Instant;

public class OilMillDropOff {

    private String oilMillId;
    private double allocatedQuantityKg;
    private Instant estimatedArrival;
    private long travelDurationMinutesFromPrevious;
    private double travelDistanceKmFromPrevious;
    private String oilMillName;
    private Double latitude;
    private Double longitude;

    // Filled by the team leader while the tour runs (real times, not estimates)
    private DropOffStatus status = DropOffStatus.PENDING;
    private Instant arrivedAt;
    private Double deliveredQuantityKg;
    private Instant deliveredAt;

    // Filled by the mill manager (stories #49, #53): what the mill weighed, next to what the team leader declared
    private ReceptionStatus receptionStatus;
    private Double receivedQuantityKg;
    private DeliveryQuality quality;
    private String qualityNote;
    private Instant receivedAt;
    private String receivedBy; // user id
    private String rejectionReason;

    public ReceptionStatus getReceptionStatus() { return receptionStatus; }
    public void setReceptionStatus(ReceptionStatus receptionStatus) { this.receptionStatus = receptionStatus; }
    public Double getReceivedQuantityKg() { return receivedQuantityKg; }
    public void setReceivedQuantityKg(Double receivedQuantityKg) { this.receivedQuantityKg = receivedQuantityKg; }
    public DeliveryQuality getQuality() { return quality; }
    public void setQuality(DeliveryQuality quality) { this.quality = quality; }
    public String getQualityNote() { return qualityNote; }
    public void setQualityNote(String qualityNote) { this.qualityNote = qualityNote; }
    public Instant getReceivedAt() { return receivedAt; }
    public void setReceivedAt(Instant receivedAt) { this.receivedAt = receivedAt; }
    public String getReceivedBy() { return receivedBy; }
    public void setReceivedBy(String receivedBy) { this.receivedBy = receivedBy; }
    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }

    // Saved before mills had a status: not reached
    public DropOffStatus getStatus() { return status != null ? status : DropOffStatus.PENDING; }
    public void setStatus(DropOffStatus status) { this.status = status; }
    public Instant getArrivedAt() { return arrivedAt; }
    public void setArrivedAt(Instant arrivedAt) { this.arrivedAt = arrivedAt; }
    public Double getDeliveredQuantityKg() { return deliveredQuantityKg; }
    public void setDeliveredQuantityKg(Double deliveredQuantityKg) { this.deliveredQuantityKg = deliveredQuantityKg; }
    public Instant getDeliveredAt() { return deliveredAt; }
    public void setDeliveredAt(Instant deliveredAt) { this.deliveredAt = deliveredAt; }

    public String getOilMillName() { return oilMillName; }
    public void setOilMillName(String oilMillName) { this.oilMillName = oilMillName; }

    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    public String getOilMillId() { return oilMillId; }
    public void setOilMillId(String oilMillId) { this.oilMillId = oilMillId; }

    public double getAllocatedQuantityKg() { return allocatedQuantityKg; }
    public void setAllocatedQuantityKg(double allocatedQuantityKg) { this.allocatedQuantityKg = allocatedQuantityKg; }

    public Instant getEstimatedArrival() { return estimatedArrival; }
    public void setEstimatedArrival(Instant estimatedArrival) { this.estimatedArrival = estimatedArrival; }

    public long getTravelDurationMinutesFromPrevious() { return travelDurationMinutesFromPrevious; }
    public void setTravelDurationMinutesFromPrevious(long travelDurationMinutesFromPrevious) { this.travelDurationMinutesFromPrevious = travelDurationMinutesFromPrevious; }

    public double getTravelDistanceKmFromPrevious() { return travelDistanceKmFromPrevious; }
    public void setTravelDistanceKmFromPrevious(double travelDistanceKmFromPrevious) { this.travelDistanceKmFromPrevious = travelDistanceKmFromPrevious; }
}