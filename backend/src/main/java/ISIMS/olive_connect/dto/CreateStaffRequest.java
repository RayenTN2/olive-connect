package ISIMS.olive_connect.dto;

import ISIMS.olive_connect.entity.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class CreateStaffRequest {

    @NotBlank(message = "Full name is required")
    private String fullName;

    @NotBlank(message = "Email is required")
    @Email(message = "Invalid email format")
    private String email;

    @NotBlank(message = "Password is required")
    @Size(min = 6, message = "Password must be at least 6 characters")
    private String password;

    @NotBlank(message = "Phone number is required")
    private String phone;

    @NotBlank(message = "CIN is required")
    @Pattern(regexp = "^[0-9]{8}$", message = "CIN must be exactly 8 digits")
    private String cin;

    @NotNull(message = "Role is required")
    private Role role;

    // The mill a MILL_MANAGER works at; ignored for other roles
    private String oilMillId;
    public String getOilMillId() { return oilMillId; }
    public void setOilMillId(String oilMillId) { this.oilMillId = oilMillId; }

    // Getters and Setters
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public String getCin() { return cin; }
    public void setCin(String cin) { this.cin = cin; }

    public Role getRole() { return role; }
    public void setRole(Role role) { this.role = role; }
}