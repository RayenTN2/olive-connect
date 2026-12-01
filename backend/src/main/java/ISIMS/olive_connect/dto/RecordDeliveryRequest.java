package ISIMS.olive_connect.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

public class RecordDeliveryRequest {

    @NotNull(message = "Delivered quantity is required")
    @DecimalMin(value = "0.0", inclusive = true, message = "Delivered quantity must be non-negative")
    private Double deliveredQuantityKg;

    public Double getDeliveredQuantityKg() { return deliveredQuantityKg; }
    public void setDeliveredQuantityKg(Double deliveredQuantityKg) { this.deliveredQuantityKg = deliveredQuantityKg; }
}
