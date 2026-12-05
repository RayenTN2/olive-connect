package ISIMS.olive_connect.controller;

import ISIMS.olive_connect.dto.CollectionTourResponse;
import ISIMS.olive_connect.dto.RecordDeliveryRequest;
import ISIMS.olive_connect.dto.RecordHarvestQuantityRequest;
import ISIMS.olive_connect.entity.CollectionTourStatus;
import ISIMS.olive_connect.service.CollectionTourService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/team-leader")
@PreAuthorize("hasAnyRole('TEAM_LEADER', 'ADMIN')")
public class TeamLeaderController {

    private final CollectionTourService tourService;

    public TeamLeaderController(CollectionTourService tourService) {
        this.tourService = tourService;
    }

    @GetMapping("/tours")
    public ResponseEntity<List<CollectionTourResponse>> getAssignedTours(
            @RequestParam(required = false) CollectionTourStatus status,
            Authentication authentication) {
        return ResponseEntity.ok(tourService.getToursForTeamLeader(authentication.getName(), status));
    }

    @GetMapping("/tours/{id}")
    public ResponseEntity<CollectionTourResponse> getAssignedTourById(
            @PathVariable String id,
            Authentication authentication) {
        return ResponseEntity.ok(tourService.getTourByIdForTeamLeader(id, authentication.getName()));
    }

    @PatchMapping("/tours/{tourId}/start")
    @PreAuthorize("hasRole('TEAM_LEADER')")
    public ResponseEntity<CollectionTourResponse> startTour(
            @PathVariable String tourId,
            Authentication authentication) {
        return ResponseEntity.ok(tourService.startTourForTeamLeader(tourId, authentication.getName()));
    }

    @PatchMapping("/tours/{tourId}/stops/{stopId}/start")
    @PreAuthorize("hasRole('TEAM_LEADER')")
    public ResponseEntity<CollectionTourResponse> startStop(
            @PathVariable String tourId,
            @PathVariable String stopId,
            Authentication authentication) {
        return ResponseEntity.ok(tourService.startStopForTeamLeader(tourId, stopId, authentication.getName()));
    }

    @PatchMapping("/tours/{tourId}/stops/{stopId}/complete")
    @PreAuthorize("hasRole('TEAM_LEADER')")
    public ResponseEntity<CollectionTourResponse> completeStop(
            @PathVariable String tourId,
            @PathVariable String stopId,
            Authentication authentication) {
        return ResponseEntity.ok(tourService.completeStopForTeamLeader(tourId, stopId, authentication.getName()));
    }

    @PatchMapping("/tours/{tourId}/stops/{stopId}/skip")
    @PreAuthorize("hasRole('TEAM_LEADER')")
    public ResponseEntity<CollectionTourResponse> skipStop(
            @PathVariable String tourId,
            @PathVariable String stopId,
            Authentication authentication) {
        return ResponseEntity.ok(tourService.skipStopForTeamLeader(tourId, stopId, authentication.getName()));
    }

    @PatchMapping("/tours/{tourId}/complete")
    @PreAuthorize("hasRole('TEAM_LEADER')")
    public ResponseEntity<CollectionTourResponse> completeTour(
            @PathVariable String tourId,
            Authentication authentication) {
        return ResponseEntity.ok(tourService.completeTourForTeamLeader(tourId, authentication.getName()));
    }

    // position: 1 for the first oil mill of the tour
    @PatchMapping("/tours/{tourId}/drop-offs/{position}/arrive")
    @PreAuthorize("hasRole('TEAM_LEADER')")
    public ResponseEntity<CollectionTourResponse> arriveAtMill(
            @PathVariable String tourId,
            @PathVariable int position,
            Authentication authentication) {
        return ResponseEntity.ok(tourService.arriveAtMillForTeamLeader(tourId, position, authentication.getName()));
    }

    @PatchMapping("/tours/{tourId}/drop-offs/{position}/deliver")
    @PreAuthorize("hasRole('TEAM_LEADER')")
    public ResponseEntity<CollectionTourResponse> recordDelivery(
            @PathVariable String tourId,
            @PathVariable int position,
            @Valid @RequestBody RecordDeliveryRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(tourService.recordDeliveryForTeamLeader(tourId, position, request, authentication.getName()));
    }

    @PatchMapping("/tours/{tourId}/stops/{stopId}/quantity")
    @PreAuthorize("hasRole('TEAM_LEADER')")
    public ResponseEntity<CollectionTourResponse> recordStopActualQuantity(
            @PathVariable String tourId,
            @PathVariable String stopId,
            @Valid @RequestBody RecordHarvestQuantityRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(tourService.recordStopActualQuantityForTeamLeader(
                tourId, stopId, request, authentication.getName()));
    }
}
