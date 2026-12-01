import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { RequestStatus } from '../../components/farmer/FarmerParts.jsx'
import { LoadError, Skeleton, Title } from '../../components/logistics/parts.jsx'
import { loadRequests, MY_REQUEST_STATUSES, REQUEST_MEANING, REQUEST_STEPS } from '../../farmer/lists.js'
import { GONE } from '../../logistics/save.js'
import { formatDate, formatInstant, formatKg, REQUEST_TYPES } from '../../planning/labels.js'
import { useLoad } from '../../planning/useLoad.js'
import './Farmer.css'

// The road of a request; a refused or cancelled one leaves it after the first step
function Steps({ status }) {
  const off = !REQUEST_STEPS.includes(status)
  const reached = off ? 0 : REQUEST_STEPS.indexOf(status)
  const steps = off ? [REQUEST_STEPS[0], status] : REQUEST_STEPS
  return (
    <ol className="farm-steps" aria-label="Avancement de la demande">
      {steps.map((step, index) => {
        const state = off ? (index === 0 ? 'done' : 'stopped') : index < reached ? 'done' : index === reached ? 'current' : 'todo'
        return (
          <li key={step} className={state} aria-current={state === 'current' || state === 'stopped' ? 'step' : undefined}>
            <span className="step-mark" aria-hidden="true" />
            {index === 0 ? 'Envoyée' : MY_REQUEST_STATUSES[step]}
          </li>
        )
      })}
    </ol>
  )
}

export default function FarmerRequestPage() {
  const { id } = useParams()
  const requests = useLoad('', loadRequests)
  const request = requests.data?.find((item) => item.id === id)
  const [askedAgain, setAskedAgain] = useState(false)
  if (requests.data && requests.checked && !request && !askedAgain) {
    setAskedAgain(true)
    requests.retry()
  }
  const back = <Link className="button-quiet back" to="/agriculteur/demandes">Toutes mes demandes</Link>

  if (!request) {
    return (
      <main className="page farmer-page">
        {back}
        {requests.error && <LoadError load={requests} />}
        {!requests.error && !requests.checked && <Skeleton label="Chargement de la demande" />}
        {requests.data && requests.checked && <h1 className="tour-gone">{GONE}</h1>}
      </main>
    )
  }

  return (
    <main className="page farmer-page">
      {back}
      <div className="page-head wrap">
        <Title>Récolte {REQUEST_TYPES[request.requestType]?.toLowerCase()} · {request.orchardName ?? 'Verger'}</Title>
        <RequestStatus status={request.status} />
      </div>
      <div className="farmer-columns">
        <section className="block" aria-label="Avancement">
          <div className="block-head"><h2>Avancement</h2></div>
          <Steps status={request.status} />
          <p className="meaning">{REQUEST_MEANING[request.status]}</p>
          {request.reviewComment && (
            <blockquote className="farm-review">
              <span className="muted">Message de la coopérative{request.reviewedAt ? `, le ${formatInstant(request.reviewedAt)}` : ''}</span>
              <p>{request.reviewComment}</p>
            </blockquote>
          )}
        </section>
        <section className="block" aria-label="Détails">
          <div className="block-head"><h2>Détails</h2></div>
          <dl className="facts">
            <div><dt>Verger</dt><dd><Link to={`/agriculteur/vergers/${encodeURIComponent(request.orchardId)}`}>{request.orchardName ?? 'Voir le verger'}</Link></dd></div>
            <div><dt>Type</dt><dd>{REQUEST_TYPES[request.requestType]}</dd></div>
            <div><dt>Date souhaitée</dt><dd>{request.preferredDate ? formatDate(request.preferredDate) : 'Aucune'}</dd></div>
            <div><dt>Quantité estimée</dt><dd>{formatKg(request.estimatedQuantityKg)}</dd></div>
            <div><dt>Envoyée le</dt><dd>{formatInstant(request.submittedAt)}</dd></div>
            {request.reviewedAt && <div><dt>Examinée le</dt><dd>{formatInstant(request.reviewedAt)}</dd></div>}
          </dl>
          {request.notes && <p className="notes"><span className="muted">Vos remarques</span>{request.notes}</p>}
        </section>
      </div>
    </main>
  )
}
