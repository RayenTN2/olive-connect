package ISIMS.olive_connect.repository;

import ISIMS.olive_connect.entity.ImportDataType;
import ISIMS.olive_connect.entity.ImportRun;
import ISIMS.olive_connect.entity.ImportStatus;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Collection;
import java.util.List;

public interface ImportRunRepository extends MongoRepository<ImportRun, String> {
    List<ImportRun> findTop200ByOrderByStartedAtDesc();
    boolean existsByDataTypeAndStatusIn(ImportDataType dataType, Collection<ImportStatus> statuses);
    List<ImportRun> findByStatusIn(Collection<ImportStatus> statuses);
}
