import { useState } from 'react'
import { Link } from 'react-router'
import { LoadError, Skeleton } from '../../components/logistics/parts.jsx'
import DeliveryTable, { Unlinked } from '../../components/pressroom/Deliveries.jsx'
import ReceptionWindow from '../../components/pressroom/ReceptionWindow.jsx'
import { revalidate } from '../../planning/cache.js'
import { formatKg } from '../../planning/labels.js'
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
  const day = capacity.data?.[0]
  const limit = day && (day.availableKg ?? day.maximumKg)

  return (
    <main className="page">
      <div className="page-head">
        <h1>{mill ? mill.name : 'Pressoir'}</h1>
        <button className="button-quiet" type="button" onClick={() => { me.retry(); deliveries.retry(); capacity.retry() }}>Actualiser</button>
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
      {mill && (
        <div className="pressroom-home">
          <section className="block" aria-labelledby="waiting">
            <div className="block-head"><h2 id="waiting">À réceptionner</h2><Link to="/pressoir/livraisons?statut=ARRIVED">Toutes les livraisons</Link></div>
            {deliveries.error && <LoadError load={deliveries} />}
            {!deliveries.error && !waiting && <Skeleton label="Chargement des livraisons" />}
            {waiting?.length === 0 && <p className="muted">Aucune livraison n’attend d’être pesée.</p>}
            {waiting?.length > 0 && <DeliveryTable deliveries={waiting} onAnswer={(delivery) => { setNotice(''); setAnswering(delivery) }} />}
          </section>
          <section className="block" aria-labelledby="today">
            <div className="block-head"><h2 id="today">Attendues aujourd’hui</h2></div>
            {!deliveries.error && !coming && <Skeleton label="Chargement des livraisons du jour" />}
            {coming?.length === 0 && <p className="muted">Aucune autre tournée n’est attendue aujourd’hui.</p>}
            {coming?.length > 0 && <DeliveryTable deliveries={coming} onAnswer={() => {}} />}
          </section>
          <section className="block" aria-labelledby="capacity">
            <div className="block-head"><h2 id="capacity">Capacité du jour</h2><Link to="/pressoir/capacite">Modifier</Link></div>
            {capacity.error && <LoadError load={capacity} />}
            {!capacity.error && !day && <Skeleton label="Chargement de la capacité" />}
            {day && (
              <dl className="facts">
                <div><dt>Disponible pour la coopérative</dt><dd>{formatKg(limit)}{day.availableKg == null ? ' (maximum)' : ''}</dd></div>
                <div><dt>Prévu par les tournées</dt><dd className={day.bookedKg > limit ? 'urgent' : undefined}>{formatKg(day.bookedKg)}</dd></div>
                <div><dt>Reste</dt><dd>{formatKg(Math.max(0, limit - day.bookedKg))}</dd></div>
              </dl>
            )}
          </section>
        </div>
      )}
    </main>
  )
}
