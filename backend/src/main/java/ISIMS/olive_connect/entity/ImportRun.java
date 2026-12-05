package ISIMS.olive_connect.entity;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

// One execution of an import (#55): what was loaded, from where, by whom, and how it went
@Document(collection = "import_runs")
public class ImportRun {

    public static final String AUTOMATIC = "AUTOMATIC";

    @Id
    private String id;

    private ImportDataType dataType;
    private String source;       // "Open-Meteo" or the uploaded file's name
    private String triggeredBy;  // AUTOMATIC or the Admin's email
    private ImportStatus status = ImportStatus.PENDING;
    private Instant startedAt;
    private Instant finishedAt;
    private int importedCount;
    private int rejectedCount;           // exact, even when rejections is cut short
    private List<ImportRejection> rejections = new ArrayList<>();
    private String errorMessage;         // why the whole import failed

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public ImportDataType getDataType() { return dataType; }
    public void setDataType(ImportDataType dataType) { this.dataType = dataType; }

    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }

    public String getTriggeredBy() { return triggeredBy; }
    public void setTriggeredBy(String triggeredBy) { this.triggeredBy = triggeredBy; }

    public ImportStatus getStatus() { return status; }
    public void setStatus(ImportStatus status) { this.status = status; }

    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }

    public Instant getFinishedAt() { return finishedAt; }
    public void setFinishedAt(Instant finishedAt) { this.finishedAt = finishedAt; }

    public int getImportedCount() { return importedCount; }
    public void setImportedCount(int importedCount) { this.importedCount = importedCount; }

    public int getRejectedCount() { return rejectedCount; }
    public void setRejectedCount(int rejectedCount) { this.rejectedCount = rejectedCount; }

    public List<ImportRejection> getRejections() { return rejections; }
    public void setRejections(List<ImportRejection> rejections) { this.rejections = rejections; }

    public String getErrorMessage() { return errorMessage; }
    public void setErrorMessage(String errorMessage) { this.errorMessage = errorMessage; }
}
