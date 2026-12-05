package ISIMS.olive_connect.dto;

import ISIMS.olive_connect.entity.Role;
import jakarta.validation.constraints.NotNull;

public class UpdateUserRoleRequest {

    @NotNull(message = "Role is required")
    private Role role;

    // The mill a MILL_MANAGER works at; ignored for other roles
    private String oilMillId;
    public String getOilMillId() { return oilMillId; }
    public void setOilMillId(String oilMillId) { this.oilMillId = oilMillId; }

    public Role getRole() {
        return role;
    }

    public void setRole(Role role) {
        this.role = role;
    }
}