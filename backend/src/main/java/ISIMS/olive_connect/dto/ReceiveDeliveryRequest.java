package ISIMS.olive_connect.dto;

import ISIMS.olive_connect.entity.DeliveryQuality;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public class ReceiveDeliveryRequest {

    @NotNull(message = "Received quantity is required")
    @DecimalMin(value = "0.0", inclusive = true, message = "Received quantity must be non-negative")
    private Double receivedQuantityKg;

    @NotNull(message = "Quality is required")
    private DeliveryQuality quality;

    @Size(max = 500, message = "Quality note must not exceed 500 characters")
    private String qualityNote;

    public Double getReceivedQuantityKg() { return receivedQuantityKg; }
    public void setReceivedQuantityKg(Double receivedQuantityKg) { this.receivedQuantityKg = receivedQuantityKg; }
    public DeliveryQuality getQuality() { return quality; }
    public void setQuality(DeliveryQuality quality) { this.quality = quality; }
    public String getQualityNote() { return qualityNote; }
    public void setQualityNote(String qualityNote) { this.qualityNote = qualityNote; }
}
