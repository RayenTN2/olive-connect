package ISIMS.olive_connect.service.imports;

import ISIMS.olive_connect.entity.ImportDataType;
import ISIMS.olive_connect.entity.ImportRejection;
import ISIMS.olive_connect.entity.ImportRun;
import ISIMS.olive_connect.entity.ImportStatus;
import ISIMS.olive_connect.exception.ResourceNotFoundException;
import ISIMS.olive_connect.repository.ImportRunRepository;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Set;

// The import history (#55): every import opens a run, and closes it as completed or failed
@Service
public class ImportService {

    static final Set<ImportStatus> ACTIVE = Set.of(ImportStatus.PENDING, ImportStatus.PROCESSING);
    static final int MAX_REJECTIONS = 100;

    private final ImportRunRepository runs;

    public ImportService(ImportRunRepository runs) {
        this.runs = runs;
    }

    public List<ImportRun> history() {
        return runs.findTop200ByOrderByStartedAtDesc();
    }

    public ImportRun get(String id) {
        return runs.findById(id).orElseThrow(() -> new ResourceNotFoundException("Import not found with id: " + id));
    }

    // shortcut: one backend instance, so a lock is enough; several instances would need a unique index on the active run
    synchronized ImportRun open(ImportDataType type, String source, String triggeredBy) {
        if (runs.existsByDataTypeAndStatusIn(type, ACTIVE)) {
            throw new IllegalStateException("Un import de ce type est déjà en cours. Attendez qu’il se termine.");
        }
        ImportRun run = new ImportRun();
        run.setDataType(type);
        run.setSource(source);
        run.setTriggeredBy(triggeredBy);
        run.setStatus(ImportStatus.PENDING);
        run.setStartedAt(Instant.now());
        return runs.save(run);
    }

    ImportRun begin(ImportRun run) {
        run.setStatus(ImportStatus.PROCESSING);
        return runs.save(run);
    }

    // The count stays exact; only the first rejections are kept
    static void reject(ImportRun run, String item, String reason) {
        run.setRejectedCount(run.getRejectedCount() + 1);
        if (run.getRejections().size() < MAX_REJECTIONS) run.getRejections().add(new ImportRejection(item, reason));
    }

    ImportRun complete(ImportRun run, int imported) {
        run.setImportedCount(imported);
        run.setStatus(ImportStatus.COMPLETED);
        run.setFinishedAt(Instant.now());
        return runs.save(run);
    }

    ImportRun fail(ImportRun run, String message) {
        run.setImportedCount(0);
        run.setStatus(ImportStatus.FAILED);
        run.setErrorMessage(message);
        run.setFinishedAt(Instant.now());
        return runs.save(run);
    }

    // A run still open at startup was cut by a stop: it will never finish by itself
    @EventListener(ApplicationReadyEvent.class)
    public void closeInterrupted() {
        for (ImportRun run : runs.findByStatusIn(ACTIVE)) {
            fail(run, "Interrompu : le serveur s’est arrêté pendant l’import.");
        }
    }
}
