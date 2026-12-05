import { describe, expect, it } from 'vitest'
import { durationText, importError, isActive, readWeatherFile, sensorResult, sensorTemplate, triggeredLabel } from './imports.js'

describe('imports', () => {
  it('knows a run that is not over', () => {
    expect(isActive({ status: 'PROCESSING' })).toBe(true)
    expect(isActive({ status: 'FAILED' })).toBe(false)
  })

  it('says who started it', () => {
    expect(triggeredLabel({ triggeredBy: 'AUTOMATIC' })).toBe('Automatique')
    expect(triggeredLabel({ triggeredBy: 'a@b.tn' })).toBe('a@b.tn')
  })

  it('tells the duration once finished', () => {
    expect(durationText({ startedAt: '2026-12-04T10:00:00Z' })).toBe('')
    expect(durationText({ startedAt: '2026-12-04T10:00:00Z', finishedAt: '2026-12-04T10:00:04Z' })).toBe('4 s')
    expect(durationText({ startedAt: '2026-12-04T10:00:00Z', finishedAt: '2026-12-04T10:02:05Z' })).toBe('2 min 05 s')
  })

  it('reads a file only when it is a list of forecasts', () => {
    expect(readWeatherFile('{').error).toMatch(/JSON lisible/)
    expect(readWeatherFile('{"a":1}').error).toMatch(/liste/)
    expect(readWeatherFile('[]').error).toMatch(/aucune/)
    expect(readWeatherFile('[{"orchardId":"o1"}]').rows).toHaveLength(1)
  })

  it('keeps the backend’s French refusals', () => {
    const message = 'Un import de ce type est déjà en cours. Attendez qu’il se termine.'
    expect(importError({ status: 400, message })).toBe(message)
    expect(importError({ status: 403, message: 'Access denied' })).toBe('Votre compte ne peut pas faire cette action.')
  })
})

describe('sensor imports', () => {
  it('builds a file to fill in, one line per orchard', () => {
    const map = { features: [{ id: 'o1' }, { id: 'o2' }] }
    expect(sensorTemplate(map, '2026-12-04T08:00:00Z')).toBe('sensorId,orchardId,measuredAt,maturityLevel\nCAPTEUR-1,o1,2026-12-04T08:00:00Z,\nCAPTEUR-1,o2,2026-12-04T08:00:00Z,\n')
    expect(sensorTemplate(null, 'x')).toBe('sensorId,orchardId,measuredAt,maturityLevel\n')
  })

  it('tells what one file gave', () => {
    expect(sensorResult({ source: 'a.csv', status: 'COMPLETED', importedCount: 1, rejectedCount: 2 })).toBe('a.csv : 1 mesure gardée, 2 rejetées.')
    expect(sensorResult({ source: 'b.json', status: 'FAILED', errorMessage: 'Ce fichier n’est pas un JSON lisible.' })).toBe('b.json : échec. Ce fichier n’est pas un JSON lisible.')
  })
})
