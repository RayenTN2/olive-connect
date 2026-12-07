import { describe, expect, it } from 'vitest'
import { seasonOf, seasonPosition } from './season.js'

describe('season', () => {
  it('finds the season of a day', () => {
    expect(seasonOf('2026-12-07').label).toBe('Saison 2026–2027')
    expect(seasonOf('2027-01-31').start).toBe('2026-10-01')
    expect(seasonOf('2027-05-10').start).toBe('2027-10-01') // off season: the coming one
  })
  it('places a day in its season', () => {
    const season = seasonOf('2026-12-07')
    expect(seasonPosition('2026-10-01', season)).toBe(0)
    expect(seasonPosition('2026-12-07', season)).toBeCloseTo(67 / 123)
    expect(seasonPosition('2027-01-31', season)).toBeCloseTo(122 / 123)
    expect(seasonPosition('2027-02-01', season)).toBeNull()
    expect(seasonPosition('2026-09-30', season)).toBeNull()
  })
})
