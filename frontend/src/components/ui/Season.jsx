import { useState } from 'react'
import { tunisDay } from '../../planning/tours.js'
import { SEASON_MONTHS, seasonOf, seasonPosition } from './season.js'
import './ui.css'

const percent = (value) => `${(value * 100).toFixed(2)}%`

// Eight olives darkening through the season: an illustration, not data. Only the bar under it (today) is real
const RIPENING = ['#7a9a3a', '#8fa43c', '#a7a23e', '#b8427a', '#9a3e7e', '#5e3a8c', '#45305e', '#2a1e2c']

/** The season ribbon of the public pages, on a dark photograph */
export function OliveSeason({ className = '' }) {
  const [today] = useState(() => tunisDay(Date.now()))
  const season = seasonOf(today)
  const at = seasonPosition(today, season)
  return (
    <div className={`olive-season ${className}`}>
      <p>{season.label.replace('Saison', 'La saison')}, d’octobre à janvier</p>
      <div className="olive-season-track" aria-hidden="true">
        {RIPENING.map((color, index) => <i key={color} style={{ left: `${4 + index * 12.6}%`, background: color, animationDelay: `${1.1 + index * 0.09}s` }} />)}
        {at !== null && <b style={{ left: percent(at) }} />}
      </div>
      <div className="olive-season-months" aria-hidden="true">
        {SEASON_MONTHS.map((month) => <span key={month.label} style={{ left: percent(month.at) }}>{month.label}</span>)}
      </div>
    </div>
  )
}
