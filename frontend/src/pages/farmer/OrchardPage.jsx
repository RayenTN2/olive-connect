import { useState } from 'react'
import { Link, useParams } from 'react-router'
import PlaceMap from '../../components/map/PlaceMap.jsx'
import { Maturity, MaturityRow, Notice, OrchardState, ProblemRow, RequestRow, Windows } from '../../components/farmer/FarmerParts.jsx'
import { useWindows } from '../../farmer/useWindows.js'
import { LoadError, Skeleton, Title } from '../../components/logistics/parts.jsx'
import { activeRequestOf, canEditOrchard, formatCoordinates, loadMaturity, loadOrchards, loadProblems, loadRequests, newestFirst } from '../../farmer/lists.js'
import { GONE } from '../../logistics/save.js'
import { formatInstant, formatNumber } from '../../planning/labels.js'
import { useLoad } from '../../planning/useLoad.js'
import './Farmer.css'

const mine = (load, id, field) => load.data?.filter((item) => item.orchardId === id).sort(newestFirst(field))

function Listed({ title, load, items, empty, children }) {
  return (
    <section className="block" aria-label={title}>
      <div className="block-head"><h2>{title}</h2></div>
      {load.error && <LoadError load={load} />}
      {!load.error && !items && <Skeleton label={`Chargement : ${title}`} />}
      {items?.length === 0 && <p className="muted block-empty">{empty}</p>}
      {items?.length > 0 && <ul className="farm-rows">{items.map(children)}</ul>}
    </section>
  )
}

export default function OrchardPage() {
  const { id } = useParams()
  const orchards = useLoad('', loadOrchards)
  const requests = useLoad('', loadRequests)
  const maturity = useLoad('', loadMaturity)
  const problems = useLoad('', loadProblems)
  const windows = useWindows()
  const orchard = orchards.data?.find((item) => item.id === id)
  // Just created, or changed elsewhere: read the list once more before saying it is gone
  const [askedAgain, setAskedAgain] = useState(false)
  if (orchards.data && orchards.checked && !orchard && !askedAgain) {
    setAskedAgain(true)
    orchards.retry()
  }
  const back = <Link className="button-quiet back" to="/agriculteur/vergers">Tous mes vergers</Link>

  if (!orchard) {
    return (
      <main className="page farmer-page">
        {back}
        {orchards.error && <LoadError load={orchards} />}
        {!orchards.error && !orchards.checked && <Skeleton label="Chargement du verger" />}
        {orchards.data && orchards.checked && <h1 className="tour-gone">{GONE}</h1>}
      </main>
    )
  }

  const active = activeRequestOf(requests.data, id)
  const editable = canEditOrchard(orchard)
  const ask = (kind) => windows.show(kind, { orchardId: id })
  return (
    <main className="page farmer-page">
      {back}
      <div className="page-head wrap">
        <Title>{orchard.name}</Title>
        <span className="head-badges"><Maturity level={orchard.currentMaturity} /><OrchardState state={orchard.harvestStatus} /></span>
      </div>
      <Notice notice={windows.notice} onClose={() => windows.setNotice(null)} />
      <Windows windows={windows} orchards={orchards.data} requests={requests.data} />

      <div className="orchard-actions">
        {active
          ? <Link className="button-quiet outline" to={`/agriculteur/demandes/${encodeURIComponent(active.id)}`}>Voir la demande en cours</Link>
          : <button className="button" type="button" aria-disabled={!requests.data} onClick={() => requests.data && ask('request')}>Demander une récolte</button>}
        <button className="button-quiet outline" type="button" onClick={() => ask('maturity')}>Signaler la maturité</button>
        <button className="button-quiet outline" type="button" onClick={() => ask('problem')}>Signaler un problème</button>
        <button className="button-quiet outline" type="button" aria-disabled={!editable} aria-describedby={editable ? undefined : 'edit-locked'} onClick={() => editable && windows.show('orchard', { orchard })}>Modifier</button>
      </div>
      {!editable && <p id="edit-locked" className="muted">La récolte est en cours : le verger ne peut pas être modifié pour l’instant.</p>}

      <div className="farmer-columns">
        <div className="farm-col">
          <section className="block" aria-label="Fiche du verger">
            <div className="block-head"><h2>Fiche</h2></div>
            <dl className="facts">
              <div><dt>Surface</dt><dd>{formatNumber(orchard.surfaceAreaHectares)} ha</dd></div>
              <div><dt>Arbres</dt><dd>{formatNumber(orchard.treeCount)}</dd></div>
              <div><dt>Variétés</dt><dd>{orchard.oliveVarieties.join(', ')}</dd></div>
              <div><dt>Coordonnées</dt><dd>{formatCoordinates(orchard.latitude, orchard.longitude)}</dd></div>
              <div><dt>Enregistré le</dt><dd>{formatInstant(orchard.createdAt)}</dd></div>
            </dl>
            <PlaceMap orchards={[orchard]} label={`Emplacement de ${orchard.name}`} className="small" />
          </section>
        </div>
        <div className="farm-col">
          <Listed title="Demandes de récolte" load={requests} items={mine(requests, id, 'submittedAt')} empty="Aucune demande pour ce verger.">
            {(request) => <RequestRow key={request.id} request={request} />}
          </Listed>
          <Listed title="Maturité signalée" load={maturity} items={mine(maturity, id, 'reportedAt')} empty="Aucun signalement de maturité.">
            {(report) => <MaturityRow key={report.id} report={report} showOrchard={false} />}
          </Listed>
          <Listed title="Problèmes signalés" load={problems} items={mine(problems, id, 'reportedAt')} empty="Aucun problème signalé.">
            {(report) => <ProblemRow key={report.id} report={report} />}
          </Listed>
        </div>
      </div>
    </main>
  )
}
