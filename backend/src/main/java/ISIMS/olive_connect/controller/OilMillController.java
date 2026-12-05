package ISIMS.olive_connect.controller;

import ISIMS.olive_connect.dto.OilMillRequest;
import ISIMS.olive_connect.dto.OilMillResponse;
import ISIMS.olive_connect.dto.MillCapacityDayResponse;
import ISIMS.olive_connect.service.MillManagerService;
import ISIMS.olive_connect.service.OilMillService;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/oil-mills")
// The Logistics Manager manages the mills (team decision of 2026-12-01); the Collection Manager reads them to plan tours
public class OilMillController {

    private final OilMillService oilMillService;
    private final MillManagerService millManagerService;

    public OilMillController(OilMillService oilMillService, MillManagerService millManagerService) {
        this.oilMillService = oilMillService;
        this.millManagerService = millManagerService;
    }

    @PostMapping
    @PreAuthorize("hasRole('LOGISTICS_MANAGER')")
    public ResponseEntity<OilMillResponse> createOilMill(@Valid @RequestBody OilMillRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(oilMillService.createOilMill(request));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('COLLECTION_MANAGER', 'LOGISTICS_MANAGER', 'ADMIN')")
    public ResponseEntity<List<OilMillResponse>> getOilMills(@RequestParam(required = false) Boolean active) {
        return ResponseEntity.ok(oilMillService.getOilMills(active));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('COLLECTION_MANAGER', 'LOGISTICS_MANAGER', 'ADMIN')")
    public ResponseEntity<OilMillResponse> getOilMillById(@PathVariable String id) {
        return ResponseEntity.ok(oilMillService.getOilMillById(id));
    }

    // Every mill's own figure for one day: { millId: kg }; a mill left out takes up to its maximum
    @GetMapping("/capacity")
    @PreAuthorize("hasAnyRole('COLLECTION_MANAGER', 'LOGISTICS_MANAGER', 'ADMIN')")
    public ResponseEntity<Map<String, Double>> getCapacityOfDay(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate day) {
        return ResponseEntity.ok(oilMillService.availableOn(day));
    }

    // What the mill said it can take each day, and what tours already booked (read-only, story #48)
    @GetMapping("/{id}/capacity")
    @PreAuthorize("hasAnyRole('COLLECTION_MANAGER', 'LOGISTICS_MANAGER', 'ADMIN')")
    public ResponseEntity<List<MillCapacityDayResponse>> getCapacity(
            @PathVariable String id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate start = PressroomController.fromOrToday(from);
        return ResponseEntity.ok(millManagerService.getCapacity(id, start, to != null ? to : start.plusDays(13)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('LOGISTICS_MANAGER')")
    public ResponseEntity<OilMillResponse> updateOilMill(
            @PathVariable String id,
            @Valid @RequestBody OilMillRequest request) {
        return ResponseEntity.ok(oilMillService.updateOilMill(id, request));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('LOGISTICS_MANAGER')")
    public ResponseEntity<OilMillResponse> updateOilMillStatus(
            @PathVariable String id,
            @RequestParam boolean active) {
        return ResponseEntity.ok(oilMillService.updateOilMillStatus(id, active));
    }
}