package ISIMS.olive_connect.service;

import ISIMS.olive_connect.dto.CreateStaffRequest;
import ISIMS.olive_connect.entity.Role;
import ISIMS.olive_connect.entity.User;
import ISIMS.olive_connect.exception.ResourceNotFoundException;
import ISIMS.olive_connect.repository.OilMillRepository;
import ISIMS.olive_connect.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AdminUserServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private RefreshTokenService refreshTokenService;
    @Mock private OilMillRepository oilMillRepository;
    @InjectMocks private AdminUserService service;

    private static CreateStaffRequest staff(Role role, String oilMillId) {
        CreateStaffRequest request = new CreateStaffRequest();
        request.setFullName("Karim Test");
        request.setEmail("karim@olive.tn");
        request.setPassword("secret1");
        request.setPhone("20000000");
        request.setCin("01234567");
        request.setRole(role);
        request.setOilMillId(oilMillId);
        return request;
    }

    @Test
    void millManager_needsAnExistingMill() {
        assertThrows(IllegalArgumentException.class, () -> service.createStaffUser(staff(Role.MILL_MANAGER, null)));
        when(oilMillRepository.existsById("gone")).thenReturn(false);
        assertThrows(ResourceNotFoundException.class, () -> service.createStaffUser(staff(Role.MILL_MANAGER, "gone")));
        verify(userRepository, never()).save(any());
    }

    @Test
    void millManager_isLinkedToItsMill_otherRolesNever() {
        when(oilMillRepository.existsById("m1")).thenReturn(true);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        assertEquals("m1", service.createStaffUser(staff(Role.MILL_MANAGER, "m1")).getOilMillId());
        assertNull(service.createStaffUser(staff(Role.TEAM_LEADER, "m1")).getOilMillId());
    }

    @Test
    void changingAMillManagerToAnotherRole_dropsTheMill() {
        User user = new User();
        user.setId("u1");
        user.setEmail("karim@olive.tn");
        user.setRole(Role.MILL_MANAGER);
        user.setOilMillId("m1");
        when(userRepository.findById("u1")).thenReturn(Optional.of(user));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        service.updateUserRole("u1", Role.LOGISTICS_MANAGER, null, "admin@olive.tn");

        assertNull(user.getOilMillId());
    }
}
