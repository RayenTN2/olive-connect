package ISIMS.olive_connect.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

public class MillCapacityRequest {

    @NotNull(message = "Available capacity is required")
    @DecimalMin(value = "0.0", inclusive = true, message = "Available capacity must be non-negative")
    private Double availableKg;

    public Double getAvailableKg() { return availableKg; }
    public void setAvailableKg(Double availableKg) { this.availableKg = availableKg; }
}
