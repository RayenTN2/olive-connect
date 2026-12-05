import { useState } from 'react'
import { useSearchParams } from 'react-router'
import FilterCounts from '../../components/FilterCounts.jsx'
import { LoadError, Skeleton } from '../../components/logistics/parts.jsx'
import DeliveryTable, { Unlinked } from '../../components/pressroom/Deliveries.jsx'
import ReceptionWindow from '../../components/pressroom/ReceptionWindow.jsx'
import { revalidate } from '../../planning/cache.js'
import { countByStatus, tunisDay } from '../../planning/tours.js'
import { useLoad } from '../../planning/useLoad.js'
import { addDays, daysBetween, loadDeliveries, loadMyMill, SITUATIONS } from '../../pressroom/pressroom.js'
import '../PlanningPage.css' // shared pieces: notices, loading
import '../ToursPage.css'
import './Pressroom.css'

const LONGEST = 61 // the backend accepts 62 days at most

export default function DeliveriesPage() {
  const [today] = useState(() => tunisDay(Date.now()))
  const [params, setParams] = useSearchParams()
  // Default: a week back, so deliveries still waiting to be weighed stay in view, and a week ahead
  const from = params.get('du') || addDays(today, -7)
  const asked = params.get('au') || addDays(today, 7)
  const to = asked < from ? from : daysBetween(from, asked) > LONGEST ? addDays(from, LONGEST) : asked
  const situation = SITUATIONS[params.get('statut')] ? params.get('statut') : ''
  const me = useLoad('', loadMyMill)
  const linked = Boolean(me.data?.mill)
  const key = `${from}|${to}`
  const deliveries = useLoad(linked ? key : null, loadDeliveries)
  const [answering, setAnswering] = useState(null)
  const [notice, setNotice] = useState('')
  const change = (changes) => {
    const next = new URLSearchParams(params)
    for (const [name, value] of Object.entries(changes)) if (value) next.set(name, value); else next.delete(name)
    setParams(next, { replace: true })
  }

  const all = deliveries.data
  const shown = all?.filter((delivery) => !situation || delivery.situation === situation)
  return (
    <main className="page">
      <div className="page-head">
        <h1>Livraisons</h1>
        <button className="button-quiet" type="button" onClick={() => { me.retry(); deliveries.retry() }}>Actualiser</button>
      </div>
      {me.error && <LoadError load={me} />}
      {me.data && !linked && <Unlinked />}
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
      {linked && (
        <>
          <FilterCounts
            allLabel="Toutes" labels={SITUATIONS} total={all?.length} value={situation}
            counts={all && countByStatus(all.map((delivery) => ({ status: delivery.situation })))}
            onChange={(next) => change({ statut: next === situation ? '' : next })}
          />
          <div className="tour-tools">
            <label>Du <input type="date" value={from} onChange={(event) => change({ du: event.target.value })} /></label>
            <label>au <input type="date" value={to} min={from} onChange={(event) => change({ au: event.target.value })} /></label>
            <span className="muted">Jour de départ des tournées</span>
          </div>
          {deliveries.error && <LoadError load={deliveries} />}
          {!deliveries.error && !shown && <Skeleton label="Chargement des livraisons" />}
          {shown?.length === 0 && <div className="empty"><p>{all.length === 0 ? 'Aucune livraison prévue sur ces dates.' : 'Aucune livraison dans cette situation.'}</p></div>}
          {shown?.length > 0 && <DeliveryTable deliveries={shown} onAnswer={(delivery) => { setNotice(''); setAnswering(delivery) }} />}
        </>
      )}
    </main>
  )
}
