package ISIMS.olive_connect.service;

import ISIMS.olive_connect.dto.MillCapacityDayResponse;
import ISIMS.olive_connect.dto.MillDeliveryResponse;
import ISIMS.olive_connect.dto.MillDeliveryResponse.Situation;
import ISIMS.olive_connect.dto.ReceiveDeliveryRequest;
import ISIMS.olive_connect.dto.RejectDeliveryRequest;
import ISIMS.olive_connect.entity.CollectionTour;
import ISIMS.olive_connect.entity.CollectionTourStatus;
import ISIMS.olive_connect.entity.DeliveryQuality;
import ISIMS.olive_connect.entity.DropOffStatus;
import ISIMS.olive_connect.entity.MillCapacity;
import ISIMS.olive_connect.entity.NotificationReferenceType;
import ISIMS.olive_connect.entity.NotificationType;
import ISIMS.olive_connect.entity.OilMill;
import ISIMS.olive_connect.entity.OilMillDropOff;
import ISIMS.olive_connect.entity.ReceptionStatus;
import ISIMS.olive_connect.entity.Role;
import ISIMS.olive_connect.entity.User;
import ISIMS.olive_connect.repository.CollectionTourRepository;
import ISIMS.olive_connect.repository.MillCapacityRepository;
import ISIMS.olive_connect.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MillManagerServiceTest {

    private static final String EMAIL = "pressoir@olive.tn";

    @Mock private UserRepository userRepository;
    @Mock private CollectionTourRepository tourRepository;
    @Mock private MillCapacityRepository millCapacityRepository;
    @Mock private OilMillService oilMillService;
    @Mock private NotificationService notificationService;
    @InjectMocks private MillManagerService service;

    private User manager;
    private OilMill mill;

    @BeforeEach
    void signedIn() {
        manager = new User();
        manager.setId("u-mill");
        manager.setEmail(EMAIL);
        manager.setRole(Role.MILL_MANAGER);
        manager.setOilMillId("m1");
        mill = new OilMill();
        mill.setId("m1");
        mill.setName("Huilerie Centrale");
        mill.setDailyCapacityKg(5000);
        lenient().when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(manager));
        lenient().when(oilMillService.findOilMill("m1")).thenReturn(mill);
    }

    private static OilMillDropOff dropOff(String millId, double kg) {
        OilMillDropOff dropOff = new OilMillDropOff();
        dropOff.setOilMillId(millId);
        dropOff.setOilMillName(millId);
        dropOff.setAllocatedQuantityKg(kg);
        return dropOff;
    }

    // Stops first at another mill, then at ours (position 2)
    private static CollectionTour tour(String id, CollectionTourStatus status, String start) {
        CollectionTour tour = new CollectionTour();
        tour.setId(id);
        tour.setTitle("Tournée " + id);
        tour.setStatus(status);
        tour.setCreatedBy("manager@olive.tn");
        tour.setPlannedStartTime(Instant.parse(start));
        tour.setDropOffs(new ArrayList<>(List.of(dropOff("m2", 300), dropOff("m1", 800))));
        return tour;
    }

    private CollectionTour given(CollectionTour tour) {
        lenient().when(tourRepository.findById(tour.getId())).thenReturn(Optional.of(tour));
        lenient().when(tourRepository.save(any(CollectionTour.class))).thenAnswer(inv -> inv.getArgument(0));
        return tour;
    }

    private static ReceiveDeliveryRequest weighed(double kg) {
        ReceiveDeliveryRequest request = new ReceiveDeliveryRequest();
        request.setReceivedQuantityKg(kg);
        request.setQuality(DeliveryQuality.GOOD);
        request.setQualityNote("  Olives saines ");
        return request;
    }

    @Test
    void accountWithoutMill_isRefused() {
        manager.setOilMillId(null);
        assertThrows(IllegalStateException.class, () -> service.getMyMill(EMAIL));
    }

    @Test
    void deliveries_listOnlyThisMill_withTheirSituation() {
        CollectionTour expected = tour("t1", CollectionTourStatus.CONFIRMED, "2026-12-05T07:00:00Z");
        CollectionTour onTheWay = tour("t2", CollectionTourStatus.IN_PROGRESS, "2026-12-04T07:00:00Z");
        CollectionTour arrived = tour("t3", CollectionTourStatus.IN_PROGRESS, "2026-12-04T08:00:00Z");
        arrived.getDropOffs().get(1).setStatus(DropOffStatus.ARRIVED);
        CollectionTour outside = tour("t4", CollectionTourStatus.CONFIRMED, "2026-12-20T07:00:00Z");
        when(tourRepository.findByDropOffsOilMillIdAndStatusIn(any(), any())).thenReturn(List.of(expected, onTheWay, arrived, outside));

        List<MillDeliveryResponse> deliveries = service.getMyDeliveries(EMAIL, LocalDate.parse("2026-12-04"), LocalDate.parse("2026-12-10"), null);

        assertEquals(List.of("t2", "t3", "t1"), deliveries.stream().map(MillDeliveryResponse::getTourId).toList());
        assertEquals(List.of(Situation.IN_TRANSIT, Situation.ARRIVED, Situation.EXPECTED), deliveries.stream().map(MillDeliveryResponse::getSituation).toList());
        assertTrue(deliveries.stream().allMatch(delivery -> delivery.getPosition() == 2 && delivery.getAllocatedQuantityKg() == 800));
        assertEquals(1, service.getMyDeliveries(EMAIL, LocalDate.parse("2026-12-04"), LocalDate.parse("2026-12-10"), Situation.ARRIVED).size());
    }

    @Test
    void receive_recordsWeightAndQuality_andTellsTheTourPlanner() {
        CollectionTour tour = given(tour("t1", CollectionTourStatus.IN_PROGRESS, "2026-12-04T07:00:00Z"));
        OilMillDropOff ours = tour.getDropOffs().get(1);
        ours.setStatus(DropOffStatus.DELIVERED);
        ours.setDeliveredQuantityKg(780.0);

        MillDeliveryResponse result = service.receive(EMAIL, "t1", 2, weighed(765));

        assertEquals(Situation.RECEIVED, result.getSituation());
        assertEquals(765.0, ours.getReceivedQuantityKg());
        assertEquals(780.0, ours.getDeliveredQuantityKg()); // the team leader's figure stays beside it
        assertEquals("Olives saines", ours.getQualityNote());
        assertEquals("u-mill", ours.getReceivedBy());
        Instant first = ours.getReceivedAt();
        assertNotNull(first);
        verify(notificationService).notifyUserByEmail(eq("manager@olive.tn"), eq(NotificationType.MILL_RECEIVED), eq("Livraison réceptionnée"),
                eq("Tournée « Tournée t1 » · Huilerie Centrale : 765 kg pesés, qualité bonne, 780 kg déclarés par le chef d’équipe."),
                eq("t1"), eq(NotificationReferenceType.COLLECTION_TOUR), any());

        service.receive(EMAIL, "t1", 2, weighed(770)); // a correction keeps the first time
        assertEquals(770.0, ours.getReceivedQuantityKg());
        assertEquals(first, ours.getReceivedAt());
    }

    @Test
    void receive_isAllowedAfterTheTourEnded_butNotBeforeTheTeamArrives() {
        given(tour("done", CollectionTourStatus.COMPLETED, "2026-12-01T07:00:00Z"));
        assertEquals(Situation.RECEIVED, service.receive(EMAIL, "done", 2, weighed(700)).getSituation());

        given(tour("road", CollectionTourStatus.IN_PROGRESS, "2026-12-04T07:00:00Z"));
        assertThrows(IllegalStateException.class, () -> service.receive(EMAIL, "road", 2, weighed(700)));

        given(tour("later", CollectionTourStatus.CONFIRMED, "2026-12-09T07:00:00Z"));
        assertThrows(IllegalStateException.class, () -> service.receive(EMAIL, "later", 2, weighed(700)));
    }

    @Test
    void anotherMillsDelivery_isForbidden() {
        CollectionTour tour = given(tour("t1", CollectionTourStatus.COMPLETED, "2026-12-01T07:00:00Z"));

        assertThrows(SecurityException.class, () -> service.receive(EMAIL, "t1", 1, weighed(300)));
        assertNull(tour.getDropOffs().get(0).getReceptionStatus());
        verify(tourRepository, never()).save(any());
    }

    @Test
    void reject_countsNothingReceived_andKeepsTheReason() {
        CollectionTour tour = given(tour("t1", CollectionTourStatus.COMPLETED, "2026-12-01T07:00:00Z"));
        RejectDeliveryRequest request = new RejectDeliveryRequest();
        request.setReason(" Olives moisies ");

        MillDeliveryResponse result = service.reject(EMAIL, "t1", 2, request);

        OilMillDropOff ours = tour.getDropOffs().get(1);
        assertEquals(Situation.REJECTED, result.getSituation());
        assertEquals(ReceptionStatus.REJECTED, ours.getReceptionStatus());
        assertEquals(0.0, ours.getReceivedQuantityKg());
        assertEquals("Olives moisies", ours.getRejectionReason());
        assertEquals(CollectionTourStatus.COMPLETED, tour.getStatus());
        verify(notificationService).notifyUserByEmail(eq("manager@olive.tn"), eq(NotificationType.MILL_REJECTED), any(), any(), eq("t1"), any(), any());
    }

    @Test
    void capacity_isNeverAboveTheMaximum_norForAPastDay() {
        LocalDate today = LocalDate.now(ZoneId.of("Africa/Tunis"));
        assertThrows(IllegalArgumentException.class, () -> service.setMyCapacity(EMAIL, today, 5001));
        assertThrows(IllegalArgumentException.class, () -> service.setMyCapacity(EMAIL, today.minusDays(1), 100));
        verify(millCapacityRepository, never()).save(any());
    }

    @Test
    void capacity_belowWhatToursBooked_isSaved_andTheCollectionManagersAreTold() {
        LocalDate day = LocalDate.now(ZoneId.of("Africa/Tunis")).plusDays(2);
        when(millCapacityRepository.findByOilMillIdAndDay("m1", day.toString())).thenReturn(Optional.empty());
        when(tourRepository.findByDropOffsOilMillIdAndStatusIn(any(), any()))
                .thenReturn(List.of(tour("t1", CollectionTourStatus.CONFIRMED, day + "T07:00:00Z")));

        MillCapacityDayResponse result = service.setMyCapacity(EMAIL, day, 500);

        assertEquals(500.0, result.getAvailableKg());
        assertEquals(800.0, result.getBookedKg());
        verify(millCapacityRepository).save(argThat(saved -> saved.getOilMillId().equals("m1") && saved.getDay().equals(day.toString()) && saved.getAvailableKg() == 500));
        verify(notificationService).notifyActiveUsersByRole(eq(Role.COLLECTION_MANAGER), eq(NotificationType.MILL_CAPACITY_LOWERED), any(), any(),
                eq("m1"), eq(NotificationReferenceType.OIL_MILL), any());
    }

    @Test
    void capacityDays_showTheMillsFigure_elseNone_andTheKgBookedThatTunisDay() {
        MillCapacity set = new MillCapacity();
        set.setOilMillId("m1");
        set.setDay("2026-12-04");
        set.setAvailableKg(2000);
        when(millCapacityRepository.findDays("m1", "2026-12-03", "2026-12-04")).thenReturn(List.of(set));
        // 23:30 UTC on the 3rd is already the 4th in Tunis
        when(tourRepository.findByDropOffsOilMillIdAndStatusIn(any(), any()))
                .thenReturn(List.of(tour("t1", CollectionTourStatus.CONFIRMED, "2026-12-03T23:30:00Z")));

        List<MillCapacityDayResponse> days = service.getCapacity("m1", LocalDate.parse("2026-12-03"), LocalDate.parse("2026-12-04"));

        assertNull(days.get(0).getAvailableKg());
        assertEquals(0.0, days.get(0).getBookedKg());
        assertEquals(2000.0, days.get(1).getAvailableKg());
        assertEquals(800.0, days.get(1).getBookedKg());
        assertEquals(5000.0, days.get(1).getMaximumKg());
    }

    @Test
    void tooLongARange_isRefused() {
        assertThrows(IllegalArgumentException.class, () -> service.getCapacity("m1", LocalDate.parse("2026-12-01"), LocalDate.parse("2027-03-01")));
    }
}
