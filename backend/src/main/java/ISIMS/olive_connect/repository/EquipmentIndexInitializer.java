package ISIMS.olive_connect.repository;

import ISIMS.olive_connect.entity.CustomEquipmentType;
import ISIMS.olive_connect.entity.Equipment;
import ISIMS.olive_connect.entity.MillCapacity;
import ISIMS.olive_connect.entity.OilMill;
import ISIMS.olive_connect.entity.WeatherForecast;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.stereotype.Component;

/**
 * US-24: Ensures the core unique indexes exist on startup (kept alongside
 * spring.data.mongodb.auto-index-creation=true, using matching index names so both are idempotent).
 * The service "already in use" checks give friendly messages; these indexes stop duplicates when
 * two requests arrive at once (e.g. a double click).
 */
@Component
public class EquipmentIndexInitializer {

    private static final Logger log = LoggerFactory.getLogger(EquipmentIndexInitializer.class);

    private final MongoTemplate mongoTemplate;

    public EquipmentIndexInitializer(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void createIndexes() {
        createUniqueIndex(Equipment.class, "reference");
        createUniqueIndex(CustomEquipmentType.class, "code");
        createUniqueIndex(OilMill.class, "name"); // the service compares names ignoring case; this stops exact twins sent at once
        createUniqueIndex(MillCapacity.class, "oilMillId", "day"); // one figure per mill per day
        createUniqueIndex(WeatherForecast.class, "orchardId", "day"); // one forecast per orchard per day
    }

    private void createUniqueIndex(Class<?> entity, String... fields) {
        try {
            Index index = new Index().unique();
            for (String field : fields) index.on(field, Sort.Direction.ASC);
            mongoTemplate.indexOps(entity).createIndex(index);
        } catch (RuntimeException ex) {
            // e.g. duplicates already stored: keep the app running, the service checks still apply
            log.error("Could not create unique index on {}.{}: {}", entity.getSimpleName(), String.join("+", fields), ex.getMessage());
        }
    }
}
