import { describe, expect, it } from 'vitest'
import { fetchedAt, forecastOf, skyOf, weatherText } from './weather.js'

const day = (orchardId, date, more = {}) => ({ orchardId, day: date, temperatureMaxC: 18.4, temperatureMinC: 8.6, precipitationMm: 0, windMaxKmh: 20.2, weatherCode: 1, fetchedAt: '2026-12-04T06:00:00Z', ...more })

describe('weather', () => {
  it('keeps one orchard’s days, in order', () => {
    const list = [day('o1', '2026-12-06'), day('o2', '2026-12-04'), day('o1', '2026-12-04')]
    expect(forecastOf(list, 'o1').map((forecast) => forecast.day)).toEqual(['2026-12-04', '2026-12-06'])
    expect(forecastOf(null, 'o1')).toEqual([])
  })

  it('says the day in one line, rain only when there is some', () => {
    expect(weatherText(day('o1', '2026-12-04'))).toBe('18° / 9° · Plutôt ensoleillé · vent 20 km/h')
    expect(weatherText(day('o1', '2026-12-04', { precipitationMm: 12.44, weatherCode: 63 }))).toBe('18° / 9° · Pluie · 12,4 mm · vent 20 km/h')
  })

  it('names an unknown code plainly', () => expect(skyOf(4)).toBe('Temps inconnu'))

  it('finds the newest fetch', () => {
    expect(fetchedAt([day('o1', 'a'), day('o1', 'b', { fetchedAt: '2026-12-04T12:00:00Z' })])).toBe('2026-12-04T12:00:00Z')
  })
})

describe('report source', () => {
  it('names the sensor, and the farmer for older reports', async () => {
    const { reportSource } = await import('./labels.js')
    expect(reportSource({ source: 'SENSOR', sensorId: 'S-1' })).toBe('Capteur S-1')
    expect(reportSource({ source: 'FARMER' })).toBe('Agriculteur')
    expect(reportSource({})).toBe('Agriculteur')
  })
})
