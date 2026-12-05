package ISIMS.olive_connect.service;

import ISIMS.olive_connect.dto.MillCapacityDayResponse;
import ISIMS.olive_connect.dto.MillDeliveryResponse;
import ISIMS.olive_connect.dto.MillDeliveryResponse.Situation;
import ISIMS.olive_connect.dto.OilMillResponse;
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
import ISIMS.olive_connect.exception.ResourceNotFoundException;
import ISIMS.olive_connect.repository.CollectionTourRepository;
import ISIMS.olive_connect.repository.MillCapacityRepository;
import ISIMS.olive_connect.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

// The mill manager works at one mill (User.oilMillId): its deliveries and its capacity per day
@Service
public class MillManagerService {

    private static final int LONGEST_RANGE_DAYS = 62;
    private static final Map<DeliveryQuality, String> QUALITY_LABELS = Map.of(
            DeliveryQuality.GOOD, "bonne", DeliveryQuality.AVERAGE, "moyenne", DeliveryQuality.POOR, "mauvaise");

    private final UserRepository userRepository;
    private final CollectionTourRepository tourRepository;
    private final MillCapacityRepository millCapacityRepository;
    private final OilMillService oilMillService;
    private final NotificationService notificationService;

    public MillManagerService(UserRepository userRepository, CollectionTourRepository tourRepository,
                              MillCapacityRepository millCapacityRepository, OilMillService oilMillService,
                              NotificationService notificationService) {
        this.userRepository = userRepository;
        this.tourRepository = tourRepository;
        this.millCapacityRepository = millCapacityRepository;
        this.oilMillService = oilMillService;
        this.notificationService = notificationService;
    }

    private static LocalDate today() {
        return LocalDate.now(ZoneId.of("Africa/Tunis"));
    }

    private User manager(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));
    }

    // The signed-in manager's mill: never taken from the request, so nobody acts on another mill
    private OilMill millOf(User manager) {
        if (manager.getOilMillId() == null) {
            throw new IllegalStateException("Your account is not linked to an oil mill. Ask an administrator.");
        }
        return oilMillService.findOilMill(manager.getOilMillId());
    }

    public OilMillResponse getMyMill(String email) {
        return OilMillResponse.fromEntity(millOf(manager(email)));
    }

    // --- Deliveries ---

    private static Situation situationOf(CollectionTour tour, OilMillDropOff dropOff) {
        if (dropOff.getReceptionStatus() == ReceptionStatus.RECEIVED) return Situation.RECEIVED;
        if (dropOff.getReceptionStatus() == ReceptionStatus.REJECTED) return Situation.REJECTED;
        // A finished tour has unloaded everywhere (tours finished before mills had a status included)
        if (dropOff.getStatus() != DropOffStatus.PENDING || tour.getStatus() == CollectionTourStatus.COMPLETED) return Situation.ARRIVED;
        return tour.getStatus() == CollectionTourStatus.IN_PROGRESS ? Situation.IN_TRANSIT : Situation.EXPECTED;
    }

    // from/to: Tunis days of the tours' departure, both included; situation: null for all
    public List<MillDeliveryResponse> getMyDeliveries(String email, LocalDate from, LocalDate to, Situation situation) {
        checkRange(from, to);
        OilMill mill = millOf(manager(email));
        List<CollectionTour> tours = tourRepository.findByDropOffsOilMillIdAndStatusIn(mill.getId(), CollectionTourService.CAPACITY_RESERVED_STATUSES)
                .stream()
                .filter(tour -> {
                    LocalDate day = CollectionTourService.tourDay(tour.getPlannedStartTime());
                    return !day.isBefore(from) && !day.isAfter(to);
                })
                .toList();
        Map<String, String> leaders = userRepository.findAllById(tours.stream().map(CollectionTour::getTeamLeaderId).filter(Objects::nonNull).distinct().toList())
                .stream().collect(Collectors.toMap(User::getId, User::getFullName, (a, b) -> a));

        List<MillDeliveryResponse> deliveries = new ArrayList<>();
        for (CollectionTour tour : tours) {
            List<OilMillDropOff> dropOffs = tour.getDropOffs();
            for (int i = 0; i < dropOffs.size(); i++) {
                OilMillDropOff dropOff = dropOffs.get(i);
                if (!mill.getId().equals(dropOff.getOilMillId())) continue;
                MillDeliveryResponse delivery = toDelivery(tour, dropOff, i + 1, leaders.get(tour.getTeamLeaderId()));
                if (situation == null || delivery.getSituation() == situation) deliveries.add(delivery);
            }
        }
        deliveries.sort(Comparator.comparing(MillDeliveryResponse::getPlannedStartTime, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(MillDeliveryResponse::getPosition));
        return deliveries;
    }

    private static MillDeliveryResponse toDelivery(CollectionTour tour, OilMillDropOff dropOff, int position, String leaderName) {
        MillDeliveryResponse delivery = new MillDeliveryResponse();
        delivery.setTourId(tour.getId());
        delivery.setTourTitle(tour.getTitle());
        delivery.setTourStatus(tour.getStatus());
        delivery.setTeamLeaderName(leaderName);
        delivery.setPosition(position);
        delivery.setPlannedStartTime(tour.getPlannedStartTime());
        delivery.setEstimatedArrival(dropOff.getEstimatedArrival());
        delivery.setAllocatedQuantityKg(dropOff.getAllocatedQuantityKg());
        delivery.setArrivedAt(dropOff.getArrivedAt());
        delivery.setDeliveredQuantityKg(dropOff.getDeliveredQuantityKg());
        delivery.setDeliveredAt(dropOff.getDeliveredAt());
        delivery.setSituation(situationOf(tour, dropOff));
        delivery.setReceivedQuantityKg(dropOff.getReceivedQuantityKg());
        delivery.setQuality(dropOff.getQuality());
        delivery.setQualityNote(dropOff.getQualityNote());
        delivery.setReceivedAt(dropOff.getReceivedAt());
        delivery.setRejectionReason(dropOff.getRejectionReason());
        return delivery;
    }

    // A delivery of the manager's mill that has arrived (or whose tour is finished: weighing can come later)
    private OilMillDropOff arrivedDelivery(CollectionTour tour, int position, OilMill mill) {
        List<OilMillDropOff> dropOffs = tour.getDropOffs() != null ? tour.getDropOffs() : List.of();
        if (position < 1 || position > dropOffs.size()) {
            throw new ResourceNotFoundException("Delivery not found at position: " + position);
        }
        OilMillDropOff dropOff = dropOffs.get(position - 1);
        if (!mill.getId().equals(dropOff.getOilMillId())) {
            throw new SecurityException("Access denied: this delivery goes to another oil mill.");
        }
        boolean running = tour.getStatus() == CollectionTourStatus.IN_PROGRESS || tour.getStatus() == CollectionTourStatus.COMPLETED;
        if (!running || situationOf(tour, dropOff) == Situation.IN_TRANSIT) {
            throw new IllegalStateException("The team has not arrived at the mill yet.");
        }
        return dropOff;
    }

    private CollectionTour tour(String tourId) {
        return tourRepository.findById(tourId).orElseThrow(() -> new ResourceNotFoundException("Collection tour not found with id: " + tourId));
    }

    // Can be corrected later, also after a refusal; the first reception time stays
    public MillDeliveryResponse receive(String email, String tourId, int position, ReceiveDeliveryRequest request) {
        User manager = manager(email);
        OilMill mill = millOf(manager);
        CollectionTour tour = tour(tourId);
        OilMillDropOff dropOff = arrivedDelivery(tour, position, mill);

        Instant now = Instant.now();
        boolean correction = dropOff.getReceptionStatus() != null;
        dropOff.setReceptionStatus(ReceptionStatus.RECEIVED);
        dropOff.setReceivedQuantityKg(request.getReceivedQuantityKg());
        dropOff.setQuality(request.getQuality());
        dropOff.setQualityNote(request.getQualityNote() != null && !request.getQualityNote().isBlank() ? request.getQualityNote().trim() : null);
        dropOff.setRejectionReason(null);
        if (dropOff.getReceivedAt() == null) dropOff.setReceivedAt(now);
        dropOff.setReceivedBy(manager.getId());
        tour.setUpdatedAt(now);
        CollectionTour saved = tourRepository.save(tour);

        String declared = dropOff.getDeliveredQuantityKg() != null ? ", " + CollectionTourService.kg(dropOff.getDeliveredQuantityKg()) + " déclarés par le chef d’équipe" : "";
        notificationService.notifyUserByEmail(saved.getCreatedBy(), NotificationType.MILL_RECEIVED,
                correction ? "Réception corrigée au pressoir" : "Livraison réceptionnée",
                "Tournée « " + saved.getTitle() + " » · " + mill.getName() + " : " + CollectionTourService.kg(request.getReceivedQuantityKg())
                        + " pesés, qualité " + QUALITY_LABELS.get(request.getQuality()) + declared + ".",
                saved.getId(), NotificationReferenceType.COLLECTION_TOUR,
                "MILL_RECEIVED:" + saved.getId() + ":" + position + ":" + CollectionTourService.kgNumber(request.getReceivedQuantityKg()) + ":" + request.getQuality());
        return toDelivery(saved, dropOff, position, null);
    }

    // A refused delivery counts 0 kg received; the tour and the harvest requests are not touched
    public MillDeliveryResponse reject(String email, String tourId, int position, RejectDeliveryRequest request) {
        User manager = manager(email);
        OilMill mill = millOf(manager);
        CollectionTour tour = tour(tourId);
        OilMillDropOff dropOff = arrivedDelivery(tour, position, mill);

        Instant now = Instant.now();
        String reason = request.getReason().trim();
        dropOff.setReceptionStatus(ReceptionStatus.REJECTED);
        dropOff.setReceivedQuantityKg(0.0);
        dropOff.setQuality(null);
        dropOff.setQualityNote(null);
        dropOff.setRejectionReason(reason);
        if (dropOff.getReceivedAt() == null) dropOff.setReceivedAt(now);
        dropOff.setReceivedBy(manager.getId());
        tour.setUpdatedAt(now);
        CollectionTour saved = tourRepository.save(tour);

        notificationService.notifyUserByEmail(saved.getCreatedBy(), NotificationType.MILL_REJECTED, "Livraison refusée au pressoir",
                "Tournée « " + saved.getTitle() + " » · " + mill.getName() + " : livraison refusée. Motif : " + reason,
                saved.getId(), NotificationReferenceType.COLLECTION_TOUR, "MILL_REJECTED:" + saved.getId() + ":" + position + ":" + reason.hashCode());
        return toDelivery(saved, dropOff, position, null);
    }

    // --- Capacity per day ---

    private static void checkRange(LocalDate from, LocalDate to) {
        if (from.isAfter(to)) throw new IllegalArgumentException("The start day must not be after the end day.");
        if (ChronoUnit.DAYS.between(from, to) >= LONGEST_RANGE_DAYS) {
            throw new IllegalArgumentException("Ask for " + LONGEST_RANGE_DAYS + " days at most.");
        }
    }

    // Kg that confirmed, running and finished tours bring to this mill, per Tunis day (same rule as the tour capacity check)
    private Map<LocalDate, Double> bookedPerDay(String millId) {
        Map<LocalDate, Double> booked = new HashMap<>();
        for (CollectionTour tour : tourRepository.findByDropOffsOilMillIdAndStatusIn(millId, CollectionTourService.CAPACITY_RESERVED_STATUSES)) {
            if (tour.getPlannedStartTime() == null) continue;
            double kg = tour.getDropOffs().stream().filter(dropOff -> millId.equals(dropOff.getOilMillId()))
                    .mapToDouble(OilMillDropOff::getAllocatedQuantityKg).sum();
            booked.merge(CollectionTourService.tourDay(tour.getPlannedStartTime()), kg, Double::sum);
        }
        return booked;
    }

    // For the mill manager and, read-only, for the cooperative's staff
    public List<MillCapacityDayResponse> getCapacity(String millId, LocalDate from, LocalDate to) {
        checkRange(from, to);
        OilMill mill = oilMillService.findOilMill(millId);
        Map<String, MillCapacity> set = millCapacityRepository
                .findDays(millId, from.toString(), to.toString())
                .stream().collect(Collectors.toMap(MillCapacity::getDay, Function.identity(), (a, b) -> a));
        Map<LocalDate, Double> booked = bookedPerDay(millId);
        List<MillCapacityDayResponse> days = new ArrayList<>();
        for (LocalDate day = from; !day.isAfter(to); day = day.plusDays(1)) {
            MillCapacity entry = set.get(day.toString());
            days.add(new MillCapacityDayResponse(day.toString(), mill.getDailyCapacityKg(),
                    entry != null ? entry.getAvailableKg() : null, booked.getOrDefault(day, 0.0), entry != null ? entry.getUpdatedAt() : null));
        }
        return days;
    }

    public List<MillCapacityDayResponse> getMyCapacity(String email, LocalDate from, LocalDate to) {
        return getCapacity(millOf(manager(email)).getId(), from, to);
    }

    // Lower than what tours already booked is allowed: the answer shows it and the Collection Managers are told
    public MillCapacityDayResponse setMyCapacity(String email, LocalDate day, double availableKg) {
        User manager = manager(email);
        OilMill mill = millOf(manager);
        if (day.isBefore(today())) throw new IllegalArgumentException("The capacity of a past day cannot be changed.");
        if (availableKg > mill.getDailyCapacityKg()) {
            throw new IllegalArgumentException("Available capacity cannot exceed the mill's maximum of "
                    + CollectionTourService.kgNumber(mill.getDailyCapacityKg()) + " kg.");
        }

        MillCapacity entry = millCapacityRepository.findByOilMillIdAndDay(mill.getId(), day.toString()).orElseGet(MillCapacity::new);
        entry.setOilMillId(mill.getId());
        entry.setDay(day.toString());
        entry.setAvailableKg(availableKg);
        entry.setUpdatedAt(Instant.now());
        entry.setUpdatedBy(manager.getId());
        millCapacityRepository.save(entry);

        double booked = bookedPerDay(mill.getId()).getOrDefault(day, 0.0);
        if (booked > availableKg) {
            notificationService.notifyActiveUsersByRole(Role.COLLECTION_MANAGER, NotificationType.MILL_CAPACITY_LOWERED, "Capacité du pressoir réduite",
                    mill.getName() + " ne peut plus recevoir que " + CollectionTourService.kg(availableKg) + " le " + day
                            + ", alors que " + CollectionTourService.kg(booked) + " sont déjà prévus par les tournées.",
                    mill.getId(), NotificationReferenceType.OIL_MILL, "MILL_CAPACITY:" + mill.getId() + ":" + day + ":" + CollectionTourService.kgNumber(availableKg));
        }
        return new MillCapacityDayResponse(day.toString(), mill.getDailyCapacityKg(), availableKg, booked, entry.getUpdatedAt());
    }
}
