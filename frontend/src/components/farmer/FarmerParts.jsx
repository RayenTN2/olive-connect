import { Link, useNavigate } from 'react-router'
import { MY_REQUEST_STATUSES, ORCHARD_STATES } from '../../farmer/lists.js'
import { formatDate, formatInstant, formatKg, maturityOf, PROBLEM_STATUSES, PROBLEMS, reportSource, REQUEST_TYPES } from '../../planning/labels.js'
import { Icon } from '../logistics/parts.jsx'
import { ICONS } from '../../farmer/icons.js'
import { MaturityWindow, OrchardWindow, ProblemWindow, RequestWindow } from './FarmerWindows.jsx'

export function Maturity({ level }) {
  const { label, color } = maturityOf(level)
  return <span className="farm-maturity"><span className="maturity-dot" style={{ background: color }} aria-hidden="true" />{label}</span>
}

export const RequestStatus = ({ status }) => <span className={`tour-status ${status}`}>{MY_REQUEST_STATUSES[status] ?? status}</span>
export const OrchardState = ({ state }) => <span className={`tour-status ${state}`}>{ORCHARD_STATES[state] ?? state}</span>
export const ProblemStatus = ({ status }) => <span className={`tour-status ${status}`}>{PROBLEM_STATUSES[status] ?? status}</span>

export function OrchardRow({ orchard }) {
  return (
    <li>
      <Link className="farm-row-card" to={`/agriculteur/vergers/${encodeURIComponent(orchard.id)}`}>
        <span className="farm-row-main">
          <strong>{orchard.name}</strong>
          <span className="muted">{orchard.treeCount} arbres · {String(orchard.surfaceAreaHectares).replace('.', ',')} ha</span>
        </span>
        <span className="farm-row-side"><Maturity level={orchard.currentMaturity} /><OrchardState state={orchard.harvestStatus} /></span>
      </Link>
    </li>
  )
}

export function RequestRow({ request }) {
  const when = request.preferredDate ? `souhaitée le ${formatDate(request.preferredDate)}` : 'sans date souhaitée'
  return (
    <li>
      <Link className="farm-row-card" to={`/agriculteur/demandes/${encodeURIComponent(request.id)}`}>
        <span className="farm-row-main">
          <strong>{request.orchardName ?? 'Verger'}</strong>
          <span className="muted">{REQUEST_TYPES[request.requestType]}, {when} · {formatKg(request.estimatedQuantityKg)}</span>
        </span>
        <span className="farm-row-side"><RequestStatus status={request.status} /><span className="muted">Envoyée le {formatInstant(request.submittedAt)}</span></span>
      </Link>
    </li>
  )
}

export function ProblemRow({ report }) {
  return (
    <li className="farm-row-card plain">
      <span className="farm-row-main">
        <strong>{PROBLEMS[report.problemType] ?? report.problemType} · {report.orchardName ?? 'Verger'}</strong>
        <span className="farm-row-text">{report.description}</span>
      </span>
      <span className="farm-row-side"><ProblemStatus status={report.status} /><span className="muted">Le {formatInstant(report.reportedAt)}</span></span>
    </li>
  )
}

export function MaturityRow({ report, showOrchard = true }) {
  return (
    <li className="farm-row-card plain">
      <span className="farm-row-main">
        <strong>{showOrchard ? report.orchardName ?? 'Verger' : `Le ${formatInstant(report.reportedAt)}`}</strong>
        {report.notes && <span className="farm-row-text">{report.notes}</span>}
      </span>
      <span className="farm-row-side">
        <Maturity level={report.maturityLevel} />
        <span className="muted">{showOrchard && `Le ${formatInstant(report.reportedAt)} · `}{report.source === 'SENSOR' ? reportSource(report) : report.verified ? 'Vérifiée' : 'Non vérifiée'}</span>
      </span>
    </li>
  )
}

// The three things a farmer comes for. onOpen(kind)
export function QuickActions({ onOpen, disabled }) {
  const actions = [['request', 'Demander une récolte'], ['maturity', 'Signaler la maturité'], ['problem', 'Signaler un problème']]
  return (
    <div className="quick-actions">
      {actions.map(([kind, label]) => (
        <button key={kind} className={`quick quick-${kind}`} type="button" aria-disabled={disabled} onClick={() => !disabled && onOpen(kind)}>
          <Icon path={ICONS[kind]} />
          {label}
        </button>
      ))}
    </div>
  )
}

export function Windows({ windows, orchards, requests }) {
  const navigate = useNavigate()
  const { open, close, setNotice } = windows
  if (!open) return null
  const done = (text, link, label) => {
    close()
    setNotice({ text, link, label })
  }
  const common = { orchards: orchards ?? [], orchardId: open.orchardId, onClose: close }
  if (open.kind === 'orchard') {
    return (
      <OrchardWindow
        orchard={open.orchard ?? null} onClose={close}
        onSaved={(saved) => {
          if (open.orchard) done('Le verger est enregistré.')
          else {
            close()
            navigate(`/agriculteur/vergers/${encodeURIComponent(saved.id)}`)
          }
        }}
      />
    )
  }
  if (open.kind === 'request') {
    return <RequestWindow {...common} requests={requests} onSaved={(saved) => done('Votre demande de récolte est envoyée. Vous serez notifié de la réponse.', `/agriculteur/demandes/${encodeURIComponent(saved.id)}`, 'Voir la demande')} />
  }
  if (open.kind === 'maturity') return <MaturityWindow {...common} onSaved={() => done('Votre signalement de maturité est enregistré.')} />
  return <ProblemWindow {...common} onSaved={() => done('Votre signalement est envoyé à la coopérative.', '/agriculteur/signalements?onglet=problemes', 'Voir mes signalements')} />
}

export function Notice({ notice, onClose }) {
  return (
    <div role="status">
      {notice && (
        <p className="page-notice farmer-notice">
          <span>{notice.text} {notice.link && <Link to={notice.link}>{notice.label}</Link>}</span>
          <button className="icon-button" type="button" aria-label="Masquer le message" onClick={onClose}>
            <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg>
          </button>
        </p>
      )}
    </div>
  )
}
