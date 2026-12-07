import { formatKg } from '../planning/labels.js'
import './WeekChart.css'

const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
const dayLabel = (day) => weekday.format(new Date(`${day}T00:00:00Z`))

/** Columns of kg for a week: solid = harvested, light = planned. capacity: kg a day the active mills take, drawn as a line */
export default function WeekChart({ days, today, capacity, labels = { done: 'Récolté', planned: 'Prévu' } }) {
  // Scaled to the kilos; the capacity line is drawn only when it fits, else it is written in the legend
  const most = Math.max(...days.map(({ done, planned }) => done + planned), 1)
  const fits = capacity > 0 && capacity <= most * 1.6
  const top = (fits ? Math.max(capacity, most) : most) * 1.15
  const height = (kg) => `${(kg / top) * 100}%`
  return (
    <figure className="week-chart">
      <div className="week-plot">
        {fits && (
          <div className="week-capacity" style={{ bottom: height(capacity) }}>
            <span>Capacité : {formatKg(capacity)} par jour</span>
          </div>
        )}
        {days.map(({ day, done, planned, tours }, index) => (
          <div key={day} className={day === today ? 'week-day today' : day < today ? 'week-day past' : 'week-day'}>
            <div className="week-stack" style={{ '--i': index }}>
              {done + planned > 0 && <span className="week-kg">{formatKg(done + planned)}</span>}
              {planned > 0 && <i className="week-bar planned" style={{ height: height(planned) }} />}
              {done > 0 && <i className="week-bar done" style={{ height: height(done) }} />}
            </div>
            <span className="week-label">{dayLabel(day)}</span>
            <span className="visually-hidden">
              {done + planned === 0 ? 'rien' : `${tours ? `${tours} ${tours > 1 ? 'tournées' : 'tournée'}, ` : ''}${labels.done} : ${formatKg(done)}, ${labels.planned} : ${formatKg(planned)}`}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="week-legend">
        <span><i className="done" />{labels.done}</span>
        <span><i className="planned" />{labels.planned}</span>
        {capacity > 0 && !fits && <span className="week-room">Capacité : jusqu’à {formatKg(capacity)} par jour</span>}
      </figcaption>
    </figure>
  )
}
