package ISIMS.olive_connect.controller;

import ISIMS.olive_connect.dto.MillCapacityDayResponse;
import ISIMS.olive_connect.dto.MillCapacityRequest;
import ISIMS.olive_connect.dto.MillDeliveryResponse;
import ISIMS.olive_connect.dto.MillDeliveryResponse.Situation;
import ISIMS.olive_connect.dto.OilMillResponse;
import ISIMS.olive_connect.dto.ReceiveDeliveryRequest;
import ISIMS.olive_connect.dto.RejectDeliveryRequest;
import ISIMS.olive_connect.service.MillManagerService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

// The mill manager's own mill only: the mill always comes from the signed-in account, never from the request
@RestController
@RequestMapping("/api/pressroom")
@PreAuthorize("hasRole('MILL_MANAGER')")
public class PressroomController {

    private static final int DEFAULT_DAYS = 14;

    private final MillManagerService millManagerService;

    public PressroomController(MillManagerService millManagerService) {
        this.millManagerService = millManagerService;
    }

    static LocalDate fromOrToday(LocalDate from) {
        return from != null ? from : LocalDate.now(ZoneId.of("Africa/Tunis"));
    }

    @GetMapping("/mill")
    public ResponseEntity<OilMillResponse> getMyMill(Authentication authentication) {
        return ResponseEntity.ok(millManagerService.getMyMill(authentication.getName()));
    }

    // Days are Tunis dates (2026-12-03), both included; default: the next 14 days
    @GetMapping("/deliveries")
    public ResponseEntity<List<MillDeliveryResponse>> getDeliveries(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Situation status,
            Authentication authentication) {
        LocalDate start = fromOrToday(from);
        return ResponseEntity.ok(millManagerService.getMyDeliveries(authentication.getName(), start, to != null ? to : start.plusDays(DEFAULT_DAYS - 1), status));
    }

    @PatchMapping("/deliveries/{tourId}/{position}/receive")
    public ResponseEntity<MillDeliveryResponse> receive(@PathVariable String tourId, @PathVariable int position,
                                                        @Valid @RequestBody ReceiveDeliveryRequest request, Authentication authentication) {
        return ResponseEntity.ok(millManagerService.receive(authentication.getName(), tourId, position, request));
    }

    @PatchMapping("/deliveries/{tourId}/{position}/reject")
    public ResponseEntity<MillDeliveryResponse> reject(@PathVariable String tourId, @PathVariable int position,
                                                       @Valid @RequestBody RejectDeliveryRequest request, Authentication authentication) {
        return ResponseEntity.ok(millManagerService.reject(authentication.getName(), tourId, position, request));
    }

    @GetMapping("/capacity")
    public ResponseEntity<List<MillCapacityDayResponse>> getCapacity(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            Authentication authentication) {
        LocalDate start = fromOrToday(from);
        return ResponseEntity.ok(millManagerService.getMyCapacity(authentication.getName(), start, to != null ? to : start.plusDays(DEFAULT_DAYS - 1)));
    }

    @PutMapping("/capacity/{day}")
    public ResponseEntity<MillCapacityDayResponse> setCapacity(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate day,
                                                               @Valid @RequestBody MillCapacityRequest request, Authentication authentication) {
        return ResponseEntity.ok(millManagerService.setMyCapacity(authentication.getName(), day, request.getAvailableKg()));
    }
}
