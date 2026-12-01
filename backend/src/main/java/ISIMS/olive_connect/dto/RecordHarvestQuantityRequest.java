package ISIMS.olive_connect.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

public class RecordHarvestQuantityRequest {

    @NotNull(message = "Actual harvested quantity is required")
    @DecimalMin(value = "0.0", inclusive = true, message = "Actual harvested quantity must be non-negative")
    private Double actualQuantityKg;

    public Double getActualQuantityKg() { return actualQuantityKg; }
    public void setActualQuantityKg(Double actualQuantityKg) { this.actualQuantityKg = actualQuantityKg; }
}
