import { useState } from 'react'
import { Link } from 'react-router'
import Figure from '../../components/Figure.jsx'
import { LoadError, Status } from '../../components/logistics/parts.jsx'
import PageLoading from '../../components/PageLoading.jsx'
import Ring from '../../components/Ring.jsx'
import { absences, dayEntries, daysKey, KINDS, resourcePath, statusAt, toursOf, typeLabel } from '../../logistics/calendar.js'
import { addDays } from '../../planning/dashboard.js'
import { freeByType } from '../../logistics/lists.js'
import { loadCalendar, loadTypes } from '../../logistics/loaders.js'
import { when } from '../../components/logistics/names.js'
import { formatLongDay, formatTime, TOUR_STATUSES } from '../../planning/labels.js'
import { tunisDay } from '../../planning/tours.js'
import { useLoad, useReady } from '../../planning/useLoad.js'
import '../PlanningPage.css' // shared pieces: notices, loading
import '../ToursPage.css'
import '../DashboardPage.css'
import './Logistics.css'

const DAYS = 7
const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`
const shortDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })

// What each resource is doing now, in the ring and the legend
const NOW = [['AVAILABLE', 'Disponible', 'var(--olive)'], ['IN_USE', 'En tournée', 'var(--blue)'], ['UNAVAILABLE', 'Indisponible', '#d9a441'], ['UNDER_MAINTENANCE', 'En maintenance', '#b86a00']]

// The next days: how many active resources are on a tour, and how many are stopped, each day
function Days({ rows, today }) {
  const active = rows.filter(({ active }) => active)
  const days = Array.from({ length: DAYS }, (_, n) => {
    const day = addDays(today, n)
    const kinds = active.map((row) => new Set(dayEntries(row.entries, day).map(({ entry }) => entry.kind)))
    return {
      day,
      busy: kinds.filter((set) => set.has('TOUR') && !set.has('MAINTENANCE') && !set.has('UNAVAILABLE')).length,
      off: kinds.filter((set) => set.has('MAINTENANCE') || set.has('UNAVAILABLE')).length,
    }
  })
  const total = Math.max(active.length, 1)
  return (
    <>
      <ol className="load-days">
        {days.map(({ day, busy, off }, index) => (
          <li key={day} className={index === 0 ? 'today' : undefined} style={{ '--i': index }}>
            <span className="load-col" aria-hidden="true">
              {off > 0 && <i className="off" style={{ height: `${(off / total) * 100}%` }} />}
              {busy > 0 && <i className="busy" style={{ height: `${(busy / total) * 100}%` }} />}
            </span>
            <b>{busy + off}<small>/{active.length}</small></b>
            <span className="load-day">{index === 0 ? 'Auj.' : shortDay.format(new Date(`${day}T00:00:00Z`))}</span>
            <span className="visually-hidden">{busy} en tournée, {off} arrêtées</span>
          </li>
        ))}
      </ol>
      <p className="legend"><span><i style={{ background: 'var(--blue)' }} />En tournée</span><span><i style={{ background: '#d9a441' }} />Indisponible ou en maintenance</span><span><i style={{ background: 'var(--wash)', boxShadow: 'inset 0 0 0 1px var(--line)' }} />Libre</span></p>
    </>
  )
}

function Content({ calendar, types, now, today }) {
  const rows = calendar.map((row) => ({ ...row, status: statusAt(row, now) }))
  const live = rows.filter(({ active }) => active)
  const workers = live.filter(({ resourceType }) => resourceType === 'WORKER')
  const equipment = live.filter(({ resourceType }) => resourceType !== 'WORKER')
  const count = (list, ...wanted) => list.filter((row) => wanted.includes(row.status)).length
  const tours = toursOf(calendar)
  const away = absences(calendar, now)
  const groups = freeByType(rows, ({ status }) => status)
  return (
    <>
      <section className="figures" aria-label="En ce moment">
        <Figure value={count(workers, 'AVAILABLE')} of={workers.length} label="ouvriers disponibles" to="/logistique/ouvriers?statut=AVAILABLE" />
        <Figure value={count(equipment, 'AVAILABLE')} of={equipment.length} label="équipements disponibles" to="/logistique/equipements?statut=AVAILABLE" />
        <Figure value={count(live, 'IN_USE')} label="ressources en tournée" to="/logistique/calendrier?etat=TOUR" />
        <Figure value={count(live, 'UNAVAILABLE', 'UNDER_MAINTENANCE')} label="arrêtées (absence, maintenance)" to="/logistique/calendrier?etat=MAINTENANCE" />
      </section>

      <div className="dash even">
        <section className="block" aria-label="Par type, en ce moment">
          <div className="block-head"><h2>Par type, en ce moment</h2></div>
          {groups.length === 0 ? <p className="muted">Aucune ressource active.</p> : (
            <ul className="rings">
              {groups.map(({ key, free, total }) => {
                const mine = live.filter((row) => (key === 'WORKER' ? row.resourceType === 'WORKER' : row.equipmentType === key))
                const to = key === 'WORKER' ? '/logistique/ouvriers' : `/logistique/equipements?${new URLSearchParams({ type: key })}`
                return (
                  <li key={key}>
                    <Link to={to}>
                      <Ring parts={NOW.map(([status, , color]) => ({ value: count(mine, status), color }))} total={total}>{free}</Ring>
                      <span className="ring-text">
                        <strong>{key === 'WORKER' ? 'Ouvriers' : typeLabel(key, types)}</strong>
                        <span className="muted">{free} {free > 1 ? 'libres' : 'libre'} sur {total}</span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="legend">{NOW.map(([status, label, color]) => <span key={status}><i style={{ background: color }} />{label}</span>)}</p>
        </section>
        <section className="block" aria-label={`Occupation, ${DAYS} prochains jours`}>
          <div className="block-head"><h2>Occupation, {DAYS} prochains jours</h2><span className="muted">Ressources prises chaque jour</span></div>
          <Days rows={rows} today={today} />
        </section>
      </div>

      <div className="dash even">
        <section className="block" aria-label="Tournées">
          <div className="block-head"><h2>Tournées, {DAYS} prochains jours</h2></div>
          {tours.length === 0 && <p className="muted">Aucune tournée confirmée.</p>}
          <ul className="periods">
            {tours.map((tour) => (
              <li key={tour.id}>
                <div className="period">
                  <span className="period-main"><span className="period-dates">{tour.title}</span><span className="muted">{when(tour.start)} à {formatTime(tour.end)}, {plural(tour.workers, 'ouvrier')}, {plural(tour.equipment, 'équipement')}</span></span>
                  <span className={`tour-status ${tour.status}`}>{TOUR_STATUSES[tour.status] ?? tour.status}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="block" aria-label="Absences et maintenances">
          <div className="block-head"><h2>Absences et maintenances, {DAYS} prochains jours</h2></div>
          {away.length === 0 && <p className="muted">Aucune période enregistrée.</p>}
          <ul className="dash-tours">
            {away.map(({ row, entry }) => (
              <li key={`${row.id} ${entry.start} ${entry.end} ${entry.reason}`}>
                <Link to={resourcePath(row)}>
                  <span className="dash-name">{row.name || row.reference}<span className="muted">{entry.reason}. {Date.parse(entry.start) > now ? `Du ${when(entry.start)} au ${when(entry.end)}` : `Jusqu’au ${when(entry.end)}`}</span></span>
                  {entry.kind === 'MAINTENANCE' ? <Status status="UNDER_MAINTENANCE" /> : <span className="tour-status UNAVAILABLE">{KINDS.UNAVAILABLE}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}

export default function LogisticsDashboardPage() {
  const [now, setNow] = useState(() => Date.now())
  const today = tunisDay(now)
  const calendar = useLoad(daysKey(today, DAYS), loadCalendar)
  const types = useLoad('types', loadTypes)
  const ready = useReady(calendar)

  return (
    <main className="page">
      <div className="page-head">
        <div className="page-title">
          <p className="muted dash-date">{formatLongDay(today)}</p>
          <h1>Ressources aujourd’hui</h1>
        </div>
        <button className="button-quiet" type="button" onClick={() => { setNow(Date.now()); calendar.retry(); types.retry() }}>Actualiser</button>
        <Link className="button" to="/logistique/calendrier">Voir le calendrier</Link>
      </div>
      {calendar.error && <LoadError load={calendar} />}
      {!calendar.error && (calendar.data ? <Content calendar={calendar.data} types={types.data} now={now} today={today} /> : !ready && <PageLoading />)}
      {!calendar.error && !calendar.data && ready && <PageLoading />}
    </main>
  )
}
