package ISIMS.olive_connect.service;

import ISIMS.olive_connect.dto.CollectionTourResponse;
import ISIMS.olive_connect.dto.RecordHarvestQuantityRequest;
import ISIMS.olive_connect.entity.CollectionTour;
import ISIMS.olive_connect.entity.CollectionTourStatus;
import ISIMS.olive_connect.entity.HarvestRequest;
import ISIMS.olive_connect.entity.HarvestRequestStatus;
import ISIMS.olive_connect.entity.Orchard;
import ISIMS.olive_connect.entity.OrchardHarvestStatus;
import ISIMS.olive_connect.entity.Role;
import ISIMS.olive_connect.entity.TourStop;
import ISIMS.olive_connect.entity.TourStopStatus;
import ISIMS.olive_connect.entity.User;
import ISIMS.olive_connect.exception.ResourceNotFoundException;
import ISIMS.olive_connect.repository.CollectionTourRepository;
import ISIMS.olive_connect.repository.EquipmentRepository;
import ISIMS.olive_connect.repository.HarvestRequestRepository;
import ISIMS.olive_connect.repository.OrchardRepository;
import ISIMS.olive_connect.repository.UserRepository;
import ISIMS.olive_connect.repository.WorkerRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TeamLeaderTourServiceTest {

    private static final String LEADER_EMAIL = "leader1@olive.tn";
    private static final String LEADER_ID = "user-tl-1";
    private static final String OTHER_LEADER_ID = "user-tl-2";

    @Mock
    private CollectionTourRepository tourRepository;
    @Mock
    private HarvestRequestRepository harvestRequestRepository;
    @Mock
    private OrchardRepository orchardRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private WorkerRepository workerRepository;
    @Mock
    private EquipmentRepository equipmentRepository;
    @Mock
    private OilMillService oilMillService;
    @Mock
    private WorkerService workerService;
    @Mock
    private WorkerAvailabilityService workerAvailabilityService;
    @Mock
    private EquipmentService equipmentService;
    @Mock
    private EquipmentAvailabilityService equipmentAvailabilityService;
    @Mock
    private TourScheduleCalculationService scheduleCalculationService;
    @Mock
    private NotificationService notificationService;

    @InjectMocks
    private CollectionTourService service;

    private static User user(String id, String email, String fullName, Role role) {
        User u = new User();
        u.setId(id);
        u.setEmail(email);
        u.setFullName(fullName);
        u.setRole(role);
        return u;
    }

    private static CollectionTour tour(String id, String teamLeaderId, CollectionTourStatus status) {
        CollectionTour t = new CollectionTour();
        t.setId(id);
        t.setTitle("Tour " + id);
        t.setTeamLeaderId(teamLeaderId);
        t.setStatus(status);
        t.setPlannedStartTime(Instant.parse("2026-11-28T07:30:00Z"));
        t.setTotalQuantityKg(800.0);
        TourStop stop = new TourStop();
        stop.setId("stop-1");
        stop.setVisitOrder(1);
        stop.setHarvestRequestId("hr-1");
        stop.setOrchardId("orchard-1");
        stop.setOrchardName("Sfax North");
        stop.setEstimatedQuantityKg(800.0);
        stop.setStatus(TourStopStatus.PENDING);
        t.setStops(List.of(stop));
        return t;
    }

    @Test
    void getToursForTeamLeader_returnsOnlyAssignedTours() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour assignedTour = tour("tour-1", LEADER_ID, CollectionTourStatus.CONFIRMED);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findByTeamLeaderIdOrderByPlannedStartTimeAsc(LEADER_ID))
                .thenReturn(List.of(assignedTour));
        when(userRepository.findAllById(List.of(LEADER_ID))).thenReturn(List.of(leader));

        List<CollectionTourResponse> result = service.getToursForTeamLeader(LEADER_EMAIL, null);

        assertEquals(1, result.size());
        assertEquals("tour-1", result.get(0).getId());
        assertEquals(LEADER_ID, result.get(0).getTeamLeaderId());
        assertEquals("Ali Ben Salah", result.get(0).getTeamLeaderName());
        assertEquals(1, result.get(0).getStops().size());

        verify(tourRepository).findByTeamLeaderIdOrderByPlannedStartTimeAsc(LEADER_ID);
        verify(tourRepository, never()).findAllByOrderByCreatedAtDesc();
    }

    @Test
    void getToursForTeamLeader_whenNoToursAssigned_returnsEmptyList() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findByTeamLeaderIdOrderByPlannedStartTimeAsc(LEADER_ID))
                .thenReturn(List.of());

        List<CollectionTourResponse> result = service.getToursForTeamLeader(LEADER_EMAIL, null);

        assertTrue(result.isEmpty());
    }

    @Test
    void getToursForTeamLeader_withStatusFilter_usesStatusQuery() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour inProgressTour = tour("tour-2", LEADER_ID, CollectionTourStatus.IN_PROGRESS);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findByTeamLeaderIdAndStatusOrderByPlannedStartTimeAsc(
                LEADER_ID, CollectionTourStatus.IN_PROGRESS))
                .thenReturn(List.of(inProgressTour));
        when(userRepository.findAllById(List.of(LEADER_ID))).thenReturn(List.of(leader));

        List<CollectionTourResponse> result = service.getToursForTeamLeader(
                LEADER_EMAIL, CollectionTourStatus.IN_PROGRESS);

        assertEquals(1, result.size());
        assertEquals(CollectionTourStatus.IN_PROGRESS, result.get(0).getStatus());
        verify(tourRepository).findByTeamLeaderIdAndStatusOrderByPlannedStartTimeAsc(
                LEADER_ID, CollectionTourStatus.IN_PROGRESS);
    }

    @Test
    void getTourByIdForTeamLeader_ownTour_returnsTour() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour assignedTour = tour("tour-1", LEADER_ID, CollectionTourStatus.CONFIRMED);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-1")).thenReturn(Optional.of(assignedTour));
        when(userRepository.findAllById(List.of(LEADER_ID))).thenReturn(List.of(leader));

        CollectionTourResponse result = service.getTourByIdForTeamLeader("tour-1", LEADER_EMAIL);

        assertEquals("tour-1", result.getId());
        assertEquals(LEADER_ID, result.getTeamLeaderId());
    }

    @Test
    void getTourByIdForTeamLeader_otherLeaderTour_throwsSecurityException() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour otherTour = tour("tour-other", OTHER_LEADER_ID, CollectionTourStatus.CONFIRMED);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-other")).thenReturn(Optional.of(otherTour));

        assertThrows(SecurityException.class,
                () -> service.getTourByIdForTeamLeader("tour-other", LEADER_EMAIL));
    }

    @Test
    void getTourByIdForTeamLeader_nonexistentTour_throwsResourceNotFoundException() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("missing")).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> service.getTourByIdForTeamLeader("missing", LEADER_EMAIL));
    }

    @Test
    void getTourByIdForTeamLeader_adminCanAccessAnyTour() {
        User admin = user("admin-1", "admin@olive.tn", "Admin", Role.ADMIN);
        CollectionTour otherTour = tour("tour-other", OTHER_LEADER_ID, CollectionTourStatus.CONFIRMED);

        when(userRepository.findByEmail("admin@olive.tn")).thenReturn(Optional.of(admin));
        when(tourRepository.findById("tour-other")).thenReturn(Optional.of(otherTour));

        CollectionTourResponse result = service.getTourByIdForTeamLeader("tour-other", "admin@olive.tn");

        assertEquals("tour-other", result.getId());
    }

    // --- Ticket #46: progress updates ---

    @Test
    void startTourForTeamLeader_confirmedTour_transitionsToInProgressAndSetsTimestamp() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour assignedTour = tour("tour-1", LEADER_ID, CollectionTourStatus.CONFIRMED);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-1")).thenReturn(Optional.of(assignedTour));
        when(tourRepository.save(any(CollectionTour.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.findAllById(List.of(LEADER_ID))).thenReturn(List.of(leader));

        CollectionTourResponse result = service.startTourForTeamLeader("tour-1", LEADER_EMAIL);

        assertEquals(CollectionTourStatus.IN_PROGRESS, result.getStatus());
        assertNotNull(result.getActualStartTime());
        assertNotNull(result.getUpdatedAt());
    }

    @Test
    void startTourForTeamLeader_plannedTour_throwsIllegalStateException() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour plannedTour = tour("tour-1", LEADER_ID, CollectionTourStatus.PLANNED);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-1")).thenReturn(Optional.of(plannedTour));

        assertThrows(IllegalStateException.class,
                () -> service.startTourForTeamLeader("tour-1", LEADER_EMAIL));
        verify(tourRepository, never()).save(any());
    }

    @Test
    void startStopForTeamLeader_pendingStop_updatesStopOrchardRequestAndTimestamp() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour inProgressTour = tour("tour-1", LEADER_ID, CollectionTourStatus.IN_PROGRESS);
        Orchard orchard = new Orchard();
        orchard.setId("orchard-1");
        orchard.setHarvestStatus(OrchardHarvestStatus.SCHEDULED);
        HarvestRequest hr = new HarvestRequest();
        hr.setId("hr-1");
        hr.setStatus(HarvestRequestStatus.SCHEDULED);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-1")).thenReturn(Optional.of(inProgressTour));
        when(orchardRepository.findById("orchard-1")).thenReturn(Optional.of(orchard));
        when(harvestRequestRepository.findById("hr-1")).thenReturn(Optional.of(hr));
        when(tourRepository.save(any(CollectionTour.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.findAllById(List.of(LEADER_ID))).thenReturn(List.of(leader));

        CollectionTourResponse result = service.startStopForTeamLeader("tour-1", "stop-1", LEADER_EMAIL);

        TourStop updatedStop = result.getStops().get(0);
        assertEquals(TourStopStatus.IN_PROGRESS, updatedStop.getStatus());
        assertNotNull(updatedStop.getStartedAt());
        assertEquals(OrchardHarvestStatus.IN_PROGRESS, orchard.getHarvestStatus());
        assertEquals(HarvestRequestStatus.IN_PROGRESS, hr.getStatus());
        verify(orchardRepository).save(orchard);
        verify(harvestRequestRepository).save(hr);
    }

    @Test
    void completeStopForTeamLeader_inProgressStop_updatesStopOrchardRequestAndTimestamp() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour inProgressTour = tour("tour-1", LEADER_ID, CollectionTourStatus.IN_PROGRESS);
        inProgressTour.getStops().get(0).setStatus(TourStopStatus.IN_PROGRESS);
        Orchard orchard = new Orchard();
        orchard.setId("orchard-1");
        orchard.setHarvestStatus(OrchardHarvestStatus.IN_PROGRESS);
        HarvestRequest hr = new HarvestRequest();
        hr.setId("hr-1");
        hr.setStatus(HarvestRequestStatus.IN_PROGRESS);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-1")).thenReturn(Optional.of(inProgressTour));
        when(orchardRepository.findById("orchard-1")).thenReturn(Optional.of(orchard));
        when(harvestRequestRepository.findById("hr-1")).thenReturn(Optional.of(hr));
        when(tourRepository.save(any(CollectionTour.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.findAllById(List.of(LEADER_ID))).thenReturn(List.of(leader));

        CollectionTourResponse result = service.completeStopForTeamLeader("tour-1", "stop-1", LEADER_EMAIL);

        TourStop updatedStop = result.getStops().get(0);
        assertEquals(TourStopStatus.COMPLETED, updatedStop.getStatus());
        assertNotNull(updatedStop.getCompletedAt());
        assertEquals(OrchardHarvestStatus.HARVESTED, orchard.getHarvestStatus());
        assertEquals(HarvestRequestStatus.COMPLETED, hr.getStatus());
    }

    @Test
    void skipStopForTeamLeader_pendingStop_doesNotMarkOrchardHarvested() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour inProgressTour = tour("tour-1", LEADER_ID, CollectionTourStatus.IN_PROGRESS);
        Orchard orchard = new Orchard();
        orchard.setId("orchard-1");
        orchard.setHarvestStatus(OrchardHarvestStatus.SCHEDULED);
        HarvestRequest hr = new HarvestRequest();
        hr.setId("hr-1");
        hr.setStatus(HarvestRequestStatus.SCHEDULED);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-1")).thenReturn(Optional.of(inProgressTour));
        when(orchardRepository.findById("orchard-1")).thenReturn(Optional.of(orchard));
        when(harvestRequestRepository.findById("hr-1")).thenReturn(Optional.of(hr));
        when(tourRepository.save(any(CollectionTour.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.findAllById(List.of(LEADER_ID))).thenReturn(List.of(leader));

        CollectionTourResponse result = service.skipStopForTeamLeader("tour-1", "stop-1", LEADER_EMAIL);

        TourStop updatedStop = result.getStops().get(0);
        assertEquals(TourStopStatus.SKIPPED, updatedStop.getStatus());
        assertNotNull(updatedStop.getSkippedAt());
        assertEquals(OrchardHarvestStatus.REQUESTED, orchard.getHarvestStatus());
        assertEquals(HarvestRequestStatus.APPROVED, hr.getStatus());
    }

    @Test
    void completeStopForTeamLeader_pendingStop_throwsIllegalStateException() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour inProgressTour = tour("tour-1", LEADER_ID, CollectionTourStatus.IN_PROGRESS);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-1")).thenReturn(Optional.of(inProgressTour));

        assertThrows(IllegalStateException.class,
                () -> service.completeStopForTeamLeader("tour-1", "stop-1", LEADER_EMAIL));
    }

    @Test
    void startStopForTeamLeader_otherLeaderTour_throwsSecurityException() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour otherTour = tour("tour-other", OTHER_LEADER_ID, CollectionTourStatus.IN_PROGRESS);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-other")).thenReturn(Optional.of(otherTour));

        assertThrows(SecurityException.class,
                () -> service.startStopForTeamLeader("tour-other", "stop-1", LEADER_EMAIL));
    }

    @Test
    void startStopForTeamLeader_nonexistentStop_throwsResourceNotFoundException() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour inProgressTour = tour("tour-1", LEADER_ID, CollectionTourStatus.IN_PROGRESS);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-1")).thenReturn(Optional.of(inProgressTour));

        assertThrows(ResourceNotFoundException.class,
                () -> service.startStopForTeamLeader("tour-1", "missing-stop", LEADER_EMAIL));
    }

    @Test
    void completeTourForTeamLeader_allStopsProcessed_completesTourAndSetsTimestamp() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour inProgressTour = tour("tour-1", LEADER_ID, CollectionTourStatus.IN_PROGRESS);
        inProgressTour.getStops().get(0).setStatus(TourStopStatus.COMPLETED);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-1")).thenReturn(Optional.of(inProgressTour));
        when(tourRepository.save(any(CollectionTour.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.findAllById(List.of(LEADER_ID))).thenReturn(List.of(leader));

        CollectionTourResponse result = service.completeTourForTeamLeader("tour-1", LEADER_EMAIL);

        assertEquals(CollectionTourStatus.COMPLETED, result.getStatus());
        assertNotNull(result.getCompletedAt());
    }

    @Test
    void completeTourForTeamLeader_withPendingStop_throwsIllegalStateException() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour inProgressTour = tour("tour-1", LEADER_ID, CollectionTourStatus.IN_PROGRESS);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-1")).thenReturn(Optional.of(inProgressTour));

        assertThrows(IllegalStateException.class,
                () -> service.completeTourForTeamLeader("tour-1", LEADER_EMAIL));
        verify(tourRepository, never()).save(any());
    }

    // --- Ticket #47: record actual harvested quantity ---

    private static RecordHarvestQuantityRequest quantityRequest(Double qty) {
        RecordHarvestQuantityRequest req = new RecordHarvestQuantityRequest();
        req.setActualQuantityKg(qty);
        return req;
    }

    @Test
    void recordStopActualQuantity_positiveQuantity_recordsOnStopAndPreservesEstimate() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour inProgressTour = tour("tour-1", LEADER_ID, CollectionTourStatus.IN_PROGRESS);
        inProgressTour.getStops().get(0).setStatus(TourStopStatus.COMPLETED);
        inProgressTour.getStops().get(0).setEstimatedQuantityKg(500.0);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-1")).thenReturn(Optional.of(inProgressTour));
        when(tourRepository.save(any(CollectionTour.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.findAllById(List.of(LEADER_ID))).thenReturn(List.of(leader));

        CollectionTourResponse result = service.recordStopActualQuantityForTeamLeader(
                "tour-1", "stop-1", quantityRequest(460.0), LEADER_EMAIL);

        TourStop stop = result.getStops().get(0);
        assertEquals("stop-1", stop.getId());
        assertEquals("orchard-1", stop.getOrchardId());
        assertEquals(500.0, stop.getEstimatedQuantityKg());
        assertEquals(460.0, stop.getActualQuantityKg());
        assertNotNull(stop.getQuantityRecordedAt());
        assertEquals(500.0, result.getTotalQuantityKg());
        assertEquals(460.0, result.getTotalActualQuantityKg());
    }

    @Test
    void recordStopActualQuantity_zeroQuantity_isAccepted() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour inProgressTour = tour("tour-1", LEADER_ID, CollectionTourStatus.IN_PROGRESS);
        inProgressTour.getStops().get(0).setStatus(TourStopStatus.COMPLETED);

        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-1")).thenReturn(Optional.of(inProgressTour));
        when(tourRepository.save(any(CollectionTour.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.findAllById(List.of(LEADER_ID))).thenReturn(List.of(leader));

        CollectionTourResponse result = service.recordStopActualQuantityForTeamLeader(
                "tour-1", "stop-1", quantityRequest(0.0), LEADER_EMAIL);

        assertEquals(0.0, result.getStops().get(0).getActualQuantityKg());
        assertEquals(0.0, result.getTotalActualQuantityKg());
    }

    @Test
    void recordStopActualQuantity_negativeQuantity_throwsIllegalArgumentException() {
        assertThrows(IllegalArgumentException.class,
                () -> service.recordStopActualQuantityForTeamLeader(
                        "tour-1", "stop-1", quantityRequest(-1.0), LEADER_EMAIL));
        verify(tourRepository, never()).save(any());
    }

    @Test
    void recordStopActualQuantity_nonexistentTour_throwsResourceNotFoundException() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("missing")).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> service.recordStopActualQuantityForTeamLeader(
                        "missing", "stop-1", quantityRequest(460.0), LEADER_EMAIL));
    }

    @Test
    void recordStopActualQuantity_nonexistentStop_throwsResourceNotFoundException() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour inProgressTour = tour("tour-1", LEADER_ID, CollectionTourStatus.IN_PROGRESS);
        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-1")).thenReturn(Optional.of(inProgressTour));

        assertThrows(ResourceNotFoundException.class,
                () -> service.recordStopActualQuantityForTeamLeader(
                        "tour-1", "missing-stop", quantityRequest(460.0), LEADER_EMAIL));
    }

    @Test
    void recordStopActualQuantity_otherLeaderTour_throwsSecurityException() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour otherTour = tour("tour-other", OTHER_LEADER_ID, CollectionTourStatus.IN_PROGRESS);
        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-other")).thenReturn(Optional.of(otherTour));

        assertThrows(SecurityException.class,
                () -> service.recordStopActualQuantityForTeamLeader(
                        "tour-other", "stop-1", quantityRequest(460.0), LEADER_EMAIL));
    }

    @Test
    void recordStopActualQuantity_skippedStop_throwsIllegalStateException() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour inProgressTour = tour("tour-1", LEADER_ID, CollectionTourStatus.IN_PROGRESS);
        inProgressTour.getStops().get(0).setStatus(TourStopStatus.SKIPPED);
        when(userRepository.findByEmail(LEADER_EMAIL)).thenReturn(Optional.of(leader));
        when(tourRepository.findById("tour-1")).thenReturn(Optional.of(inProgressTour));

        assertThrows(IllegalStateException.class,
                () -> service.recordStopActualQuantityForTeamLeader(
                        "tour-1", "stop-1", quantityRequest(460.0), LEADER_EMAIL));
    }

    @Test
    void recomputeTotals_doesNotOverwriteActualQuantities() {
        CollectionTour tour = tour("tour-1", LEADER_ID, CollectionTourStatus.IN_PROGRESS);
        TourStop stop = tour.getStops().get(0);
        stop.setEstimatedQuantityKg(500.0);
        stop.setActualQuantityKg(460.0);
        Instant recordedAt = Instant.parse("2026-11-29T14:00:00Z");
        stop.setQuantityRecordedAt(recordedAt);

        // Simulate planning update changing estimated quantity
        stop.setEstimatedQuantityKg(650.0);
        service.recomputeTotals(tour);

        assertEquals(650.0, tour.getTotalQuantityKg());
        assertEquals(460.0, stop.getActualQuantityKg());
        assertEquals(recordedAt, stop.getQuantityRecordedAt());
        assertEquals(460.0, tour.getTotalActualQuantityKg());
    }

    @Test
    void getTourById_collectionManagerSeesRecordedActualQuantity() {
        User leader = user(LEADER_ID, LEADER_EMAIL, "Ali Ben Salah", Role.TEAM_LEADER);
        CollectionTour tour = tour("tour-1", LEADER_ID, CollectionTourStatus.IN_PROGRESS);
        TourStop stop = tour.getStops().get(0);
        stop.setActualQuantityKg(460.0);
        stop.setQuantityRecordedAt(Instant.parse("2026-11-29T14:00:00Z"));
        tour.setTotalActualQuantityKg(460.0);

        when(tourRepository.findById("tour-1")).thenReturn(Optional.of(tour));
        when(userRepository.findAllById(List.of(LEADER_ID))).thenReturn(List.of(leader));

        CollectionTourResponse managerView = service.getTourById("tour-1");

        assertEquals(460.0, managerView.getTotalActualQuantityKg());
        assertEquals(460.0, managerView.getStops().get(0).getActualQuantityKg());
        assertNotNull(managerView.getStops().get(0).getQuantityRecordedAt());
    }
}
