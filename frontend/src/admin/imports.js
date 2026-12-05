import { getImports } from '../api/imports.js'
import { logisticsError } from '../logistics/save.js'
import { rememberList } from '../planning/useLoad.js'

export const loadImports = rememberList('admin-imports', () => getImports())

// entity/ImportDataType, entity/ImportStatus
export const DATA_TYPES = { WEATHER: 'Météo', MATURITY_SENSORS: 'Maturité (capteurs)' }
export const IMPORT_STATUSES = { PENDING: 'En attente', PROCESSING: 'En cours', COMPLETED: 'Terminé', FAILED: 'Échoué' }
// The badge colours of the shared status chips (FAILED has its own, in Admin.css)
export const IMPORT_CHIP = { PENDING: 'PENDING', PROCESSING: 'IN_PROGRESS', COMPLETED: 'APPROVED', FAILED: 'FAILED' }

export const isActive = (run) => run.status === 'PENDING' || run.status === 'PROCESSING'
export const triggeredLabel = (run) => (run.triggeredBy === 'AUTOMATIC' ? 'Automatique' : run.triggeredBy)

export function durationText(run) {
  if (!run.startedAt || !run.finishedAt) return ''
  const seconds = Math.max(0, Math.round((Date.parse(run.finishedAt) - Date.parse(run.startedAt)) / 1000))
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, '0')} s`
}

// The uploaded file: a list of { orchardId, day, temperatureMaxC, ... }, like GET /api/weather answers
export function readWeatherFile(text) {
  let rows
  try {
    rows = JSON.parse(text)
  } catch {
    return { error: 'Ce fichier n’est pas un JSON lisible.' }
  }
  if (!Array.isArray(rows)) return { error: 'Le fichier doit contenir une liste de prévisions : [ { "orchardId": …, "day": … }, … ].' }
  if (rows.length === 0) return { error: 'Le fichier ne contient aucune prévision.' }
  return { rows }
}

// A file to fill in: one line per orchard, the level left empty (SensorImportService.COLUMNS)
export function sensorTemplate(orchards, now) {
  const lines = (orchards?.features ?? []).map((feature) => `CAPTEUR-1,${feature.id},${now},`)
  return ['sensorId,orchardId,measuredAt,maturityLevel', ...lines].join('\n') + '\n'
}

// What one sensor import did, in a sentence
export function sensorResult(run) {
  if (run.status === 'FAILED') return `${run.source} : échec. ${run.errorMessage}`
  return `${run.source} : ${run.importedCount} ${run.importedCount > 1 ? 'mesures gardées' : 'mesure gardée'}, ${run.rejectedCount} ${run.rejectedCount > 1 ? 'rejetées' : 'rejetée'}.`
}

// The backend already writes these refusals in French
const FRENCH = [/déjà en cours/, /aucune prévision/, /dépasse \d+ lignes/, /fichier est vide/]

export const importError = (failure) => (FRENCH.some((pattern) => pattern.test(failure?.message ?? '')) ? failure.message : logisticsError(failure))
