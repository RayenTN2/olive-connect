// The olive season runs from 1 October to 31 January (123 days). Days are 'YYYY-MM-DD' strings, Tunis time.
export const SEASON_DAYS = 123

export function seasonOf(day) {
  const [year, month] = day.split('-').map(Number)
  const startYear = month >= 10 ? year : month === 1 ? year - 1 : year // February to September: the coming season
  return { start: `${startYear}-10-01`, end: `${startYear + 1}-01-31`, label: `Saison ${startYear}–${startYear + 1}` }
}

const dayNumber = (day) => Date.UTC(...day.split('-').map((part, index) => Number(part) - (index === 1 ? 1 : 0))) / 86_400_000

// Position of a day in its season, 0 to 1; null when the day is outside the season
export function seasonPosition(day, season) {
  const offset = dayNumber(day) - dayNumber(season.start)
  return offset < 0 || offset >= SEASON_DAYS ? null : offset / SEASON_DAYS
}

export const SEASON_MONTHS = [
  { label: 'Octobre', at: 0 },
  { label: 'Novembre', at: 31 / SEASON_DAYS },
  { label: 'Décembre', at: 61 / SEASON_DAYS },
  { label: 'Janvier', at: 92 / SEASON_DAYS },
]
