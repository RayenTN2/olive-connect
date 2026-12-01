package ISIMS.olive_connect.service;

import ISIMS.olive_connect.dto.ReportProblemRequest;
import ISIMS.olive_connect.dto.ReviewHarvestRequestDto;
import ISIMS.olive_connect.entity.HarvestRequest;
import ISIMS.olive_connect.entity.HarvestRequestStatus;
import ISIMS.olive_connect.entity.NotificationReferenceType;
import ISIMS.olive_connect.entity.NotificationType;
import ISIMS.olive_connect.entity.Orchard;
import ISIMS.olive_connect.entity.ProblemReport;
import ISIMS.olive_connect.entity.ProblemStatus;
import ISIMS.olive_connect.entity.ProblemType;
import ISIMS.olive_connect.entity.Role;
import ISIMS.olive_connect.entity.User;
import ISIMS.olive_connect.repository.HarvestRequestRepository;
import ISIMS.olive_connect.repository.OrchardRepository;
import ISIMS.olive_connect.repository.ProblemReportRepository;
import ISIMS.olive_connect.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NotificationIntegrationFlowsTest {

    @Mock private HarvestRequestRepository harvestRequestRepository;
    @Mock private ProblemReportRepository problemReportRepository;
    @Mock private OrchardRepository orchardRepository;
    @Mock private UserRepository userRepository;
    @Mock private NotificationService notificationService;

    @InjectMocks private HarvestRequestService harvestRequestService;
    @InjectMocks private ProblemReportService problemReportService;

    @Test
    void reviewHarvestRequest_accepted_notifiesFarmer() {
        User manager = new User();
        manager.setId("cm-1");
        manager.setEmail("cm@olive.tn");

        HarvestRequest hr = new HarvestRequest();
        hr.setId("hr-1");
        hr.setOrchardId("orchard-1");
        hr.setFarmerId("farmer-1");
        hr.setStatus(HarvestRequestStatus.PENDING);

        Orchard orchard = new Orchard();
        orchard.setId("orchard-1");
        orchard.setName("Sfax North");

        when(userRepository.findByEmail("cm@olive.tn")).thenReturn(Optional.of(manager));
        when(harvestRequestRepository.findById("hr-1")).thenReturn(Optional.of(hr));
        when(harvestRequestRepository.save(any(HarvestRequest.class))).thenAnswer(inv -> inv.getArgument(0));
        when(orchardRepository.findById("orchard-1")).thenReturn(Optional.of(orchard));

        ReviewHarvestRequestDto dto = new ReviewHarvestRequestDto();
        dto.setAccepted(true);

        harvestRequestService.reviewHarvestRequest("hr-1", dto, "cm@olive.tn");

        verify(notificationService).notifyUser(
                eq("farmer-1"),
                eq(NotificationType.HARVEST_REQUEST_APPROVED),
                anyString(),
                anyString(),
                eq("hr-1"),
                eq(NotificationReferenceType.HARVEST_REQUEST),
                eq("HARVEST_REVIEW:hr-1:APPROVED")
        );
    }

    @Test
    void reportProblem_andUpdateStatus_notifyCollectionManagersAndFarmer() {
        User farmer = new User();
        farmer.setId("farmer-1");
        farmer.setEmail("farmer@olive.tn");

        Orchard orchard = new Orchard();
        orchard.setId("orchard-1");
        orchard.setFarmerId("farmer-1");
        orchard.setName("Sfax North");

        when(userRepository.findByEmail("farmer@olive.tn")).thenReturn(Optional.of(farmer));
        when(orchardRepository.findById("orchard-1")).thenReturn(Optional.of(orchard));
        when(problemReportRepository.save(any(ProblemReport.class))).thenAnswer(inv -> {
            ProblemReport r = inv.getArgument(0);
            if (r.getId() == null) r.setId("pr-1");
            return r;
        });

        ReportProblemRequest req = new ReportProblemRequest();
        req.setOrchardId("orchard-1");
        req.setProblemType(ProblemType.PEST_INFESTATION);
        req.setDescription("Olive fly detected");

        problemReportService.reportProblem(req, "farmer@olive.tn");

        verify(notificationService).notifyActiveUsersByRole(
                eq(Role.COLLECTION_MANAGER),
                eq(NotificationType.FIELD_ALERT_CREATED),
                anyString(),
                anyString(),
                eq("pr-1"),
                eq(NotificationReferenceType.PROBLEM_REPORT),
                eq("FIELD_ALERT_CREATED:pr-1")
        );

        ProblemReport existing = new ProblemReport();
        existing.setId("pr-1");
        existing.setOrchardId("orchard-1");
        existing.setFarmerId("farmer-1");
        existing.setStatus(ProblemStatus.PENDING_REVIEW);
        when(problemReportRepository.findById("pr-1")).thenReturn(Optional.of(existing));

        problemReportService.updateReportStatus("pr-1", ProblemStatus.RESOLVED);

        verify(notificationService).notifyUser(
                eq("farmer-1"),
                eq(NotificationType.FIELD_ALERT_UPDATED),
                anyString(),
                anyString(),
                eq("pr-1"),
                eq(NotificationReferenceType.PROBLEM_REPORT),
                eq("FIELD_ALERT_STATUS:pr-1:RESOLVED")
        );
    }
}
