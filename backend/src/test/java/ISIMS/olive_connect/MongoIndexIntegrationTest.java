package ISIMS.olive_connect;

import ISIMS.olive_connect.entity.CollectionTour;
import ISIMS.olive_connect.entity.CustomEquipmentType;
import ISIMS.olive_connect.entity.Equipment;
import ISIMS.olive_connect.entity.EquipmentUnavailability;
import ISIMS.olive_connect.entity.HarvestRequest;
import ISIMS.olive_connect.entity.MaturityReport;
import ISIMS.olive_connect.entity.MillCapacity;
import ISIMS.olive_connect.entity.Notification;
import ISIMS.olive_connect.entity.OilMill;
import ISIMS.olive_connect.entity.Orchard;
import ISIMS.olive_connect.entity.ProblemReport;
import ISIMS.olive_connect.entity.RefreshToken;
import ISIMS.olive_connect.entity.User;
import ISIMS.olive_connect.entity.WeatherForecast;
import ISIMS.olive_connect.entity.Worker;
import ISIMS.olive_connect.entity.WorkerUnavailability;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.mongodb.test.autoconfigure.DataMongoTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.IndexField;
import org.springframework.data.mongodb.core.index.IndexInfo;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mongodb.MongoDBContainer;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Verifies that spring.data.mongodb.auto-index-creation=true creates all declared
 * @Indexed, @CompoundIndex, and @GeoSpatialIndexed indexes in MongoDB.
 */
@DataMongoTest
@Testcontainers(disabledWithoutDocker = true)
class MongoIndexIntegrationTest {

    @Container
    @ServiceConnection
    static MongoDBContainer mongo = new MongoDBContainer("mongo:7.0");

    @Autowired
    private MongoTemplate mongoTemplate;

    @Test
    void allDeclaredEntityIndexesAreCreatedAutomatically() {
        assertHasIndexNamed(CollectionTour.class, "status_plannedStart_idx");
        assertHasIndexNamed(CollectionTour.class, "dropOffs_mill_status_idx");
        assertHasIndexNamed(CollectionTour.class, "teamLeader_status_plannedStart_idx");
        assertHasIndexField(CollectionTour.class, "assignedWorkerIds");
        assertHasIndexField(CollectionTour.class, "assignedEquipmentIds");

        assertHasUniqueIndex(CustomEquipmentType.class, "code_1", "code");

        assertHasUniqueIndex(Equipment.class, "reference_1", "reference");
        assertHasIndexField(Equipment.class, "type");
        assertHasIndexField(Equipment.class, "active");

        assertHasIndexNamed(EquipmentUnavailability.class, "equipment_startTime_idx");
        assertHasIndexField(EquipmentUnavailability.class, "startTime");

        assertHasIndexNamed(HarvestRequest.class, "orchard_created_idx");
        assertHasIndexNamed(HarvestRequest.class, "farmer_created_idx");
        assertHasIndexNamed(HarvestRequest.class, "status_type_created_idx");
        assertHasIndexNamed(HarvestRequest.class, "requestType_created_idx");

        assertHasIndexNamed(MaturityReport.class, "orchard_reported_idx");
        assertHasIndexNamed(MaturityReport.class, "farmer_reported_idx");
        assertHasIndexNamed(MaturityReport.class, "sensor_orchard_reported_idx");

        assertHasUniqueIndex(MillCapacity.class, "oilMillId_1_day_1", "oilMillId");

        assertHasIndexNamed(Notification.class, "recipient_read_created_idx");
        assertHasIndexField(Notification.class, "createdAt");
        IndexInfo dedupIndex = findByField(Notification.class, "deduplicationKey");
        assertTrue(dedupIndex.isUnique(), "Notification.deduplicationKey index must be unique");
        assertTrue(dedupIndex.isSparse(), "Notification.deduplicationKey index must be sparse");

        assertHasUniqueIndex(OilMill.class, "name_1", "name");
        assertHasIndexField(OilMill.class, "active");

        assertHasIndexField(Orchard.class, "farmerId");
        assertHasIndexField(Orchard.class, "currentMaturity");
        assertHasIndexField(Orchard.class, "harvestStatus");
        IndexInfo geoIndex = findByField(Orchard.class, "location");
        assertTrue(
                geoIndex.getIndexFields().stream().anyMatch(f -> "location".equals(f.getKey()) && f.isGeo()),
                "Orchard.location must have a geospatial (2dsphere) index"
        );

        assertHasIndexNamed(ProblemReport.class, "orchard_reported_idx");
        assertHasIndexNamed(ProblemReport.class, "farmer_reported_idx");
        assertHasIndexNamed(ProblemReport.class, "status_reported_idx");

        assertHasIndexField(RefreshToken.class, "email");
        assertTrue(findByField(RefreshToken.class, "token").isUnique(), "RefreshToken.token index must be unique");
        IndexInfo ttlIndex = findByField(RefreshToken.class, "expiryDate");
        assertTrue(ttlIndex.getExpireAfter().isPresent() && ttlIndex.getExpireAfter().get().isZero(),
                "RefreshToken.expiryDate index must be a TTL index with expireAfter=0s");

        assertTrue(findByField(User.class, "email").isUnique(), "User.email index must be unique");
        assertHasIndexField(User.class, "role");
        assertHasIndexField(User.class, "status");

        assertHasUniqueIndex(WeatherForecast.class, "orchardId_1_day_1", "orchardId");

        assertHasIndexField(Worker.class, "active");

        assertHasIndexNamed(WorkerUnavailability.class, "worker_startTime_idx");
        assertHasIndexField(WorkerUnavailability.class, "startTime");
    }

    private void assertHasIndexNamed(Class<?> entity, String indexName) {
        Set<String> names = mongoTemplate.indexOps(entity).getIndexInfo().stream()
                .map(IndexInfo::getName)
                .collect(Collectors.toSet());
        assertTrue(names.contains(indexName),
                () -> "Expected index '" + indexName + "' on " + entity.getSimpleName() + ", found: " + names);
    }

    private void assertHasIndexField(Class<?> entity, String field) {
        findByField(entity, field);
    }

    private void assertHasUniqueIndex(Class<?> entity, String expectedName, String field) {
        IndexInfo info = findByField(entity, field);
        assertTrue(info.isUnique(), () -> "Expected unique index on " + entity.getSimpleName() + "." + field);
        assertTrue(expectedName.equals(info.getName()),
                () -> "Expected index name '" + expectedName + "' on " + entity.getSimpleName() + ", found: " + info.getName());
    }

    private IndexInfo findByField(Class<?> entity, String field) {
        List<IndexInfo> infos = mongoTemplate.indexOps(entity).getIndexInfo();
        return infos.stream()
                .filter(info -> info.getIndexFields().stream().map(IndexField::getKey).anyMatch(field::equals))
                .findFirst()
                .orElseThrow(() -> new AssertionError(
                        "Expected index on " + entity.getSimpleName() + "." + field + ", found: " + infos));
    }
}
