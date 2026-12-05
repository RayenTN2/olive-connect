package ISIMS.olive_connect.repository;

import ISIMS.olive_connect.entity.MaturityLevel;
import ISIMS.olive_connect.entity.MaturityReport;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface MaturityReportRepository extends MongoRepository<MaturityReport, String> {

    List<MaturityReport> findByOrchardIdOrderByReportedAtDesc(String orchardId);

    List<MaturityReport> findByFarmerIdOrderByReportedAtDesc(String farmerId);

    List<MaturityReport> findAllByOrderByReportedAtDesc();

    List<MaturityReport> findByMaturityLevelOrderByReportedAtDesc(MaturityLevel maturityLevel);

    // Sensor import: a reading already loaded, and the orchard's newest report from any source
    boolean existsBySensorIdAndOrchardIdAndReportedAt(String sensorId, String orchardId, Instant reportedAt);

    Optional<MaturityReport> findFirstByOrchardIdOrderByReportedAtDesc(String orchardId);
}