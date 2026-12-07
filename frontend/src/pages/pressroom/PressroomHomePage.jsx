import { useState } from 'react'
import { Link } from 'react-router'
import { LoadError, Skeleton } from '../../components/logistics/parts.jsx'
import DeliveryTable, { Unlinked } from '../../components/pressroom/Deliveries.jsx'
import ReceptionWindow from '../../components/pressroom/ReceptionWindow.jsx'
import { revalidate } from '../../planning/cache.js'
import Figure from '../../components/Figure.jsx'
import Ring from '../../components/Ring.jsx'
import WeekChart from '../../components/WeekChart.jsx'
import { formatKg, formatLongDay, formatTime } from '../../planning/labels.js'
import { tunisDay } from '../../planning/tours.js'
import { useLoad } from '../../planning/useLoad.js'
import { addDays, loadCapacity, loadDeliveries, loadMyMill } from '../../pressroom/pressroom.js'
import '../PlanningPage.css' // shared pieces: notices, loading
import '../ToursPage.css'
import '../DashboardPage.css'
import './Pressroom.css'

export default function PressroomHomePage() {
  const [today] = useState(() => tunisDay(Date.now()))
  const me = useLoad('', loadMyMill)
  const mill = me.data?.mill
  // Two weeks back: a delivery not weighed yet stays on the list
  const key = `${addDays(today, -14)}|${addDays(today, 1)}`
  const deliveries = useLoad(mill ? key : null, loadDeliveries)
  const capacity = useLoad(mill ? `${today}|${today}` : null, loadCapacity)
  const [answering, setAnswering] = useState(null)
  const [notice, setNotice] = useState('')

  const waiting = deliveries.data?.filter(({ situation }) => situation === 'ARRIVED')
  const coming = deliveries.data?.filter(({ situation, plannedStartTime }) => ['EXPECTED', 'IN_TRANSIT'].includes(situation) && tunisDay(plannedStartTime) === today)
  const receivedToday = deliveries.data?.filter(({ situation, receivedAt }) => situation === 'RECEIVED' && receivedAt && tunisDay(receivedAt) === today)
  const day = capacity.data?.[0]
  const limit = day && (day.availableKg ?? day.maximumKg)
  const sum = (list, field) => (list ?? []).reduce((total, item) => total + (Number(item[field]) || 0), 0)
  // The last seven days, today last: kg received, and kg still expected today
  const days = deliveries.data && Array.from({ length: 7 }, (_, n) => {
    const at = addDays(today, n - 6)
    const done = sum(deliveries.data.filter(({ situation, receivedAt }) => situation === 'RECEIVED' && receivedAt && tunisDay(receivedAt) === at), 'receivedQuantityKg')
    const planned = at === today ? sum([...(coming ?? []), ...(waiting ?? [])], 'allocatedQuantityKg') : 0
    return { day: at, done, planned, tours: 0 }
  })

  return (
    <main className="page">
      <div className="page-head">
        <div className="page-title">
          <p className="muted dash-date">{mill ? `${mill.name}, ${formatLongDay(today)}` : formatLongDay(today)}</p>
          <h1>Réception du jour</h1>
        </div>
        <button className="button-quiet" type="button" onClick={() => { me.retry(); deliveries.retry(); capacity.retry() }}>Actualiser</button>
        <Link className="button" to="/pressoir/livraisons">Toutes les livraisons</Link>
      </div>
      {me.error && <LoadError load={me} />}
      {!me.error && !me.data && <Skeleton label="Chargement du pressoir" />}
      {me.data && !mill && <Unlinked />}
      <div role="status">{notice && <p className="page-notice">{notice}</p>}</div>
      {answering && (
        <ReceptionWindow
          delivery={answering} onClose={() => setAnswering(null)}
          onSaved={(saved) => {
            setAnswering(null)
            setNotice(saved.situation === 'REJECTED' ? `Livraison de « ${saved.tourTitle} » refusée.` : `Livraison de « ${saved.tourTitle} » réceptionnée.`)
            revalidate(`pressroom-deliveries|${key}`)
          }}
        />
      )}
      {mill && deliveries.data && (
        <section className="figures" aria-label="Aujourd’hui en chiffres">
          <Figure value={waiting.length} label={waiting.length > 1 ? 'livraisons à peser' : 'livraison à peser'} to="/pressoir/livraisons?statut=ARRIVED" />
          <Figure value={coming.length} label={`${coming.length > 1 ? 'attendues' : 'attendue'} aujourd’hui, ${formatKg(sum(coming, 'allocatedQuantityKg'))}`} />
          <Figure value={sum(receivedToday, 'receivedQuantityKg')} format={formatKg} label="reçus aujourd’hui" />
          {day ? <Figure value={Math.max(0, limit - day.bookedKg)} format={formatKg} label="de capacité encore libre" to="/pressoir/capacite" /> : <div className="figure skeleton" />}
        </section>
      )}
      {mill && (
        <div className="dash">
          <section className="block" aria-labelledby="waiting">
            <div className="block-head"><h2 id="waiting">À peser</h2><span className="muted">Livraisons arrivées, pas encore réceptionnées</span></div>
            {deliveries.error && <LoadError load={deliveries} />}
            {!deliveries.error && !waiting && <Skeleton label="Chargement des livraisons" />}
            {waiting?.length === 0 && <p className="weigh-empty">Aucune livraison n’attend d’être pesée.</p>}
            {waiting?.length > 0 && (
              <ul className="weigh-list">
                {waiting.map((delivery) => (
                  <li key={`${delivery.tourId}-${delivery.position}`}>
                    <span className="weigh-main">
                      <strong>{delivery.tourTitle}</strong>
                      <span className="muted">{[delivery.teamLeaderName, delivery.deliveredQuantityKg != null && `déclaré ${formatKg(delivery.deliveredQuantityKg)}`, delivery.arrivedAt && `arrivé à ${formatTime(delivery.arrivedAt)}`].filter(Boolean).join(', ')}</span>
                    </span>
                    <button className="button small" type="button" onClick={() => { setNotice(''); setAnswering(delivery) }}>Réceptionner</button>
                  </li>
                ))}
              </ul>
            )}
            <h3>Les 7 derniers jours</h3>
            {days && <WeekChart days={days} today={today} capacity={limit} labels={{ done: 'Reçu', planned: 'Attendu' }} />}
          </section>
          <section className="block" aria-labelledby="capacity">
            <div className="block-head"><h2 id="capacity">Capacité du jour</h2><Link to="/pressoir/capacite">Modifier</Link></div>
            {capacity.error && <LoadError load={capacity} />}
            {!capacity.error && !day && <Skeleton label="Chargement de la capacité" />}
            {day && (
              <>
                <div className="capacity-ring">
                  <Ring parts={[{ value: Math.min(day.bookedKg, limit), color: day.bookedKg > limit ? 'var(--danger)' : 'var(--olive)' }]} total={limit}>
                    {limit > 0 ? `${Math.round((day.bookedKg / limit) * 100)} %` : '–'}
                  </Ring>
                  <p>{day.bookedKg > limit ? 'Les tournées prévues dépassent la capacité du jour.' : `Les tournées prévues occupent ${formatKg(day.bookedKg)} sur ${formatKg(limit)}.`}</p>
                </div>
                <dl className="facts">
                  <div><dt>Disponible pour la coopérative</dt><dd>{formatKg(limit)}{day.availableKg == null ? ' (maximum)' : ''}</dd></div>
                  <div><dt>Prévu par les tournées</dt><dd className={day.bookedKg > limit ? 'urgent' : undefined}>{formatKg(day.bookedKg)}</dd></div>
                  <div><dt>Reste</dt><dd>{formatKg(Math.max(0, limit - day.bookedKg))}</dd></div>
                </dl>
              </>
            )}
          </section>
        </div>
      )}
      {mill && (
        <section className="block expected" aria-labelledby="today">
          <div className="block-head"><h2 id="today">Attendues aujourd’hui</h2></div>
          {!deliveries.error && !coming && <Skeleton label="Chargement des livraisons du jour" />}
          {coming?.length === 0 && <p className="muted">Aucune autre tournée n’est attendue aujourd’hui.</p>}
          {coming?.length > 0 && <DeliveryTable deliveries={coming} onAnswer={() => {}} />}
        </section>
      )}
    </main>
  )
}
