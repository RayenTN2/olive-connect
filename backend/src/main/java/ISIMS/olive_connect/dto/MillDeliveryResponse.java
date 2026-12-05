package ISIMS.olive_connect.dto;

import ISIMS.olive_connect.entity.CollectionTourStatus;
import ISIMS.olive_connect.entity.DeliveryQuality;

import java.time.Instant;

// A delivery to a mill: one mill stop of a tour, seen from the mill (stories #49, #53)
public class MillDeliveryResponse {

    // EXPECTED (tour confirmed), IN_TRANSIT (tour running, team not there yet), ARRIVED, RECEIVED, REJECTED
    public enum Situation { EXPECTED, IN_TRANSIT, ARRIVED, RECEIVED, REJECTED }

    private String tourId;
    private String tourTitle;
    private CollectionTourStatus tourStatus;
    private String teamLeaderName;
    private int position; // the mill's place in the tour, used by receive/reject
    private Instant plannedStartTime;
    private Instant estimatedArrival;
    private double allocatedQuantityKg;
    private Instant arrivedAt;
    private Double deliveredQuantityKg; // declared by the team leader
    private Instant deliveredAt;
    private Situation situation;
    private Double receivedQuantityKg; // weighed by the mill
    private DeliveryQuality quality;
    private String qualityNote;
    private Instant receivedAt;
    private String rejectionReason;

    public String getTourId() { return tourId; }
    public void setTourId(String tourId) { this.tourId = tourId; }
    public String getTourTitle() { return tourTitle; }
    public void setTourTitle(String tourTitle) { this.tourTitle = tourTitle; }
    public CollectionTourStatus getTourStatus() { return tourStatus; }
    public void setTourStatus(CollectionTourStatus tourStatus) { this.tourStatus = tourStatus; }
    public String getTeamLeaderName() { return teamLeaderName; }
    public void setTeamLeaderName(String teamLeaderName) { this.teamLeaderName = teamLeaderName; }
    public int getPosition() { return position; }
    public void setPosition(int position) { this.position = position; }
    public Instant getPlannedStartTime() { return plannedStartTime; }
    public void setPlannedStartTime(Instant plannedStartTime) { this.plannedStartTime = plannedStartTime; }
    public Instant getEstimatedArrival() { return estimatedArrival; }
    public void setEstimatedArrival(Instant estimatedArrival) { this.estimatedArrival = estimatedArrival; }
    public double getAllocatedQuantityKg() { return allocatedQuantityKg; }
    public void setAllocatedQuantityKg(double allocatedQuantityKg) { this.allocatedQuantityKg = allocatedQuantityKg; }
    public Instant getArrivedAt() { return arrivedAt; }
    public void setArrivedAt(Instant arrivedAt) { this.arrivedAt = arrivedAt; }
    public Double getDeliveredQuantityKg() { return deliveredQuantityKg; }
    public void setDeliveredQuantityKg(Double deliveredQuantityKg) { this.deliveredQuantityKg = deliveredQuantityKg; }
    public Instant getDeliveredAt() { return deliveredAt; }
    public void setDeliveredAt(Instant deliveredAt) { this.deliveredAt = deliveredAt; }
    public Situation getSituation() { return situation; }
    public void setSituation(Situation situation) { this.situation = situation; }
    public Double getReceivedQuantityKg() { return receivedQuantityKg; }
    public void setReceivedQuantityKg(Double receivedQuantityKg) { this.receivedQuantityKg = receivedQuantityKg; }
    public DeliveryQuality getQuality() { return quality; }
    public void setQuality(DeliveryQuality quality) { this.quality = quality; }
    public String getQualityNote() { return qualityNote; }
    public void setQualityNote(String qualityNote) { this.qualityNote = qualityNote; }
    public Instant getReceivedAt() { return receivedAt; }
    public void setReceivedAt(Instant receivedAt) { this.receivedAt = receivedAt; }
    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }
}
