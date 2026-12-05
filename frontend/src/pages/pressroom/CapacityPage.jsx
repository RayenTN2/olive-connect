import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { setCapacity } from '../../api/pressroom.js'
import { LoadError, Skeleton } from '../../components/logistics/parts.jsx'
import { Unlinked } from '../../components/pressroom/Deliveries.jsx'
import { useRun } from '../../logistics/useRun.js'
import { revalidate } from '../../planning/cache.js'
import { formatKg, formatLongDay } from '../../planning/labels.js'
import { tunisDay } from '../../planning/tours.js'
import { useLoad } from '../../planning/useLoad.js'
import { addDays, checkCapacity, loadCapacity, loadMyMill, pressroomError } from '../../pressroom/pressroom.js'
import '../PlanningPage.css' // shared pieces: notices, loading
import '../ToursPage.css'
import './Pressroom.css'

const DAYS = 14

// One day: what tours already booked, and what the mill can still take from the cooperative
function Day({ day, past, onSaved }) {
  const limit = day.availableKg ?? day.maximumKg
  const [text, setText] = useState(day.availableKg != null ? String(day.availableKg) : '')
  const [error, setError] = useState('')
  const run = useRun(pressroomError)
  const typed = checkCapacity(text, day.maximumKg)
  const lowering = typed.value != null && typed.value < day.bookedKg
  const over = day.bookedKg > limit

  function save(event) {
    event.preventDefault()
    if (typed.error) return setError(typed.error)
    setError('')
    run.run(async () => onSaved(await setCapacity(day.day, typed.value)))
  }

  return (
    <tr className={past ? 'past' : undefined}>
      <th scope="row">{formatLongDay(day.day)}</th>
      <td className="numeric">{formatKg(day.maximumKg)}</td>
      <td>
        <span className="load"><span className={over ? 'load-bar over' : 'load-bar'} style={{ width: `${Math.min(100, limit > 0 ? (day.bookedKg / limit) * 100 : day.bookedKg > 0 ? 100 : 0)}%` }} /></span>
        <span className={over ? 'urgent' : 'muted'}>{over ? `Dépassé : ${formatKg(day.bookedKg)} prévus pour ${formatKg(limit)}` : `${formatKg(day.bookedKg)} prévus`}</span>
      </td>
      <td>
        {past ? (day.availableKg != null ? formatKg(day.availableKg) : 'Maximum') : (
          <form className="capacity-form" onSubmit={save} noValidate>
            <label className="visually-hidden" htmlFor={`capacity-${day.day}`}>Capacité disponible le {formatLongDay(day.day)}, en kg</label>
            <input
              id={`capacity-${day.day}`} type="text" inputMode="decimal" placeholder={`${day.maximumKg} (maximum)`} value={text}
              aria-invalid={error ? true : undefined} aria-describedby={`capacity-${day.day}-note`}
              onChange={(event) => { setText(event.target.value); setError('') }}
            />
            <button className="button-quiet" type="submit" aria-disabled={run.busy}>{run.busy ? 'Enregistrement…' : 'Enregistrer'}</button>
            <span id={`capacity-${day.day}-note`} className={error || run.error ? 'urgent' : 'muted'} role={error || run.error ? 'alert' : undefined}>
              {error || run.error || (lowering ? `Des tournées prévoient déjà ${formatKg(day.bookedKg)} ce jour-là : les responsables de collecte seront prévenus.` : '')}
            </span>
          </form>
        )}
      </td>
    </tr>
  )
}

export default function CapacityPage() {
  const [today] = useState(() => tunisDay(Date.now()))
  const [params, setParams] = useSearchParams()
  const from = params.get('du') || today
  const key = `${from}|${addDays(from, DAYS - 1)}`
  const me = useLoad('', loadMyMill)
  const mill = me.data?.mill
  const capacity = useLoad(mill ? key : null, loadCapacity)
  const [notice, setNotice] = useState('')
  const move = (days) => { setNotice(''); setParams({ du: addDays(from, days) }, { replace: true }) }

  return (
    <main className="page">
      <div className="page-head">
        <h1>Capacité</h1>
        <button className="button-quiet" type="button" onClick={() => { me.retry(); capacity.retry() }}>Actualiser</button>
      </div>
      {me.error && <LoadError load={me} />}
      {me.data && !mill && <Unlinked />}
      {mill && (
        <>
          <p className="muted capacity-lead">
            Ce que {mill.name} peut encore recevoir des tournées de la coopérative chaque jour, au plus {formatKg(mill.dailyCapacityKg)}.
            Sans valeur saisie, le maximum s’applique. Les autres livraisons du pressoir ne sont pas connues de l’application : déduisez-les ici.
          </p>
          <div role="status">{notice && <p className="page-notice">{notice}</p>}</div>
          <div className="tour-tools">
            <button className="button-quiet" type="button" onClick={() => move(-DAYS)}>← 14 jours précédents</button>
            <button className="button-quiet" type="button" onClick={() => move(DAYS)}>14 jours suivants →</button>
            {from !== today && <button className="button-quiet" type="button" onClick={() => { setNotice(''); setParams({}, { replace: true }) }}>Aujourd’hui</button>}
          </div>
          {capacity.error && <LoadError load={capacity} />}
          {!capacity.error && !capacity.data && <Skeleton label="Chargement de la capacité" />}
          {capacity.data && (
            <table className="tours capacity">
              <thead><tr><th scope="col">Jour</th><th scope="col" className="numeric">Maximum</th><th scope="col">Prévu par les tournées</th><th scope="col">Disponible pour la coopérative</th></tr></thead>
              <tbody>
                {capacity.data.map((day) => (
                  <Day
                    key={`${day.day}-${day.availableKg}`} day={day} past={day.day < today}
                    onSaved={(saved) => {
                      setNotice(`${formatLongDay(saved.day)} : ${formatKg(saved.availableKg)} disponibles.${saved.bookedKg > saved.availableKg ? ' Les responsables de collecte sont prévenus.' : ''}`)
                      revalidate(`pressroom-capacity|${key}`)
                    }}
                  />
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </main>
  )
}
