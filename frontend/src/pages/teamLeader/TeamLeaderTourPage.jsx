import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  arriveAtMill,
  completeAssignedTour,
  completeTourStop,
  getAssignedTour,
  recordDelivery,
  recordStopQuantity,
  skipTourStop,
  startAssignedTour,
  startTourStop,
} from '../../api/teamLeader.js'
import { loadErrorMessage } from '../../auth/messages.js'
import PlanningMap from '../../components/map/PlanningMap.jsx'
import {
  equipmentTypeLabel,
  equipmentTypes,
  formatInstant,
  formatKg,
  formatMinutes,
  formatNumber,
  formatTime,
  TOUR_STATUSES,
} from '../../planning/labels.js'
import { deliveredTotal, leftToUnload, remainingRoute, stopsInOrder } from '../../planning/progress.js'
import {
  actionErrorText,
  canArriveAtMill,
  canCompleteStop,
  canCompleteTour,
  canRecordDelivery,
  canRecordStopQuantity,
  canSkipStop,
  canStartStop,
  canStartTour,
  MILL_STATUSES,
  millStatusOf,
  STOP_STATUSES,
  stopIdOf,
  stopStatusOf,
  validateActualQuantity,
} from '../../teamLeader/helpers.js'
import '../PlanningPage.css'
import '../ToursPage.css'
import '../TourPage.css'
import '../../components/planning/TourBuilder.css'
import '../../components/planning/TourReview.css'
import './TeamLeaderTourPage.css'

function Fact({ term, children }) {
  return <div><dt>{term}</dt><dd>{children}</dd></div>
}

const formatTimestamp = (value) => (value ? `${formatInstant(value)}, ${formatTime(value)}` : null)

// id: unique per form; label: read by screen readers; current: the kg already recorded, or null
function QuantityForm({ id, label, current, max, busy, onSave }) {
  const [value, setValue] = useState(() => (current != null ? String(current) : ''))
  const [validationError, setValidationError] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    const check = validateActualQuantity(value, max)
    if (!check.valid) {
      setValidationError(check.error)
      return
    }
    setValidationError('')
    onSave(check.value)
  }

  return (
    <form className="tl-qty-form" onSubmit={handleSubmit} noValidate>
      <label className="visually-hidden" htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        min="0"
        step="any"
        placeholder="Quantité (kg)"
        value={value}
        disabled={busy}
        onChange={(event) => {
          setValue(event.target.value)
          if (validationError) setValidationError('')
        }}
      />
      <button className="button-quiet" type="submit" disabled={busy}>
        {current != null ? 'Mettre à jour' : 'Enregistrer'}
      </button>
      {validationError && <p className="urgent" role="alert">{validationError}</p>}
    </form>
  )
}

export default function TeamLeaderTourPage() {
  const { id } = useParams()
  const [tour, setTour] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [actionState, setActionState] = useState({ busy: false, error: '', notice: '' })
  const [selectedId, setSelectedId] = useState(null)
  const busyRef = useRef(false)

  const load = useCallback(async () => {
    setLoadError('')
    setNotFound(false)
    try {
      setTour(await getAssignedTour(id))
    } catch (failure) {
      if (failure.status === 404) setNotFound(true)
      else if (failure.status === 403) setLoadError('Accès refusé : cette tournée ne vous est pas assignée.')
      else setLoadError(loadErrorMessage(failure.status))
    }
  }, [id])

  useEffect(() => {
    let active = true
    getAssignedTour(id)
      .then((data) => { if (active) setTour(data) })
      .catch((failure) => {
        if (!active) return
        if (failure.status === 404) setNotFound(true)
        else if (failure.status === 403) setLoadError('Accès refusé : cette tournée ne vous est pas assignée.')
        else setLoadError(loadErrorMessage(failure.status))
      })
    return () => { active = false }
  }, [id])

  async function runAction(work, successMessage) {
    if (busyRef.current) return
    busyRef.current = true
    setActionState({ busy: true, error: '', notice: '' })
    try {
      const updated = await work()
      setTour(updated)
      setActionState({ busy: false, error: '', notice: successMessage })
    } catch (failure) {
      const message = actionErrorText(failure.message) || loadErrorMessage(failure.status)
      setActionState({ busy: false, error: message, notice: '' })
    } finally {
      busyRef.current = false
    }
  }

  const places = useMemo(() => {
    if (!tour) return null
    const located = ({ latitude, longitude }) => latitude != null && longitude != null
    const line = remainingRoute(tour) // the part already travelled is not drawn
    return {
      rows: tour.stops.map((stop) => ({
        id: stop.orchardId,
        name: stop.orchardName,
        position: located(stop) ? [stop.latitude, stop.longitude] : null,
        harvest: null,
      })),
      mills: tour.dropOffs.map((item) => ({
        id: item.oilMillId,
        name: item.oilMillName,
        latitude: item.latitude,
        longitude: item.longitude,
      })),
      route: {
        line,
        real: tour.routeEstimated === false,
        points: [...line, ...[...tour.stops, ...tour.dropOffs].filter(located).map(({ latitude, longitude }) => [latitude, longitude])],
      },
    }
  }, [tour])

  const back = <Link className="back-link" to="/chef-equipe/tournees">← Mes tournées</Link>

  if (loadError) {
    return (
      <main className="page">
        {back}
        <div className="notice" role="alert">
          <p>{loadError}</p>
          <button className="button-quiet" type="button" onClick={load}>Réessayer</button>
        </div>
      </main>
    )
  }

  if (notFound) {
    return (
      <main className="page">
        <div className="empty">
          <p>Cette tournée n’existe pas ou n’est plus disponible.</p>
          <Link className="button" to="/chef-equipe/tournees">Voir mes tournées</Link>
        </div>
      </main>
    )
  }

  if (!tour) {
    return (
      <main className="page">
        <div className="loading" role="status">
          <span className="visually-hidden">Chargement de la tournée</span>
          {[1, 2, 3].map((n) => <div className="skeleton" key={n} />)}
        </div>
      </main>
    )
  }

  const hasRemainingStops = tour.status === 'IN_PROGRESS' && !canCompleteTour(tour)
  const stopIds = places.rows.map((row) => row.id)
  const millIds = places.mills.map((mill) => mill.id)

  return (
    <main className="tour-page">
      <aside className="builder review float-left" aria-label="Détails de la tournée">
        <div className="builder-head">
          <div>
            {back}
            <h1>{tour.title}</h1>
            <p className="muted" role="status">
              <strong className={`tour-status ${tour.status}`}>{TOUR_STATUSES[tour.status] ?? tour.status}</strong>{' '}
              {actionState.notice}
            </p>
          </div>
          <button className="button-quiet" type="button" disabled={actionState.busy} onClick={load}>Actualiser</button>
        </div>

        <div className="builder-foot">
          {actionState.error && <p className="urgent" role="alert">{actionState.error}</p>}
          <div className="tl-tour-actions">
            {canStartTour(tour) && (
              <button
                className="button"
                type="button"
                disabled={actionState.busy}
                onClick={() => runAction(() => startAssignedTour(tour.id), 'La tournée a démarré.')}
              >
                Démarrer la tournée
              </button>
            )}
            {canCompleteTour(tour) && (
              <button
                className="button"
                type="button"
                disabled={actionState.busy}
                onClick={() => runAction(() => completeAssignedTour(tour.id), 'La tournée est terminée.')}
              >
                Terminer la tournée
              </button>
            )}
          </div>
          {hasRemainingStops && (
            <p className="muted">Les arrêts se font dans l’ordre. Terminez ou ignorez chaque verger, puis enregistrez la quantité déchargée à chaque pressoir avant de clôturer la tournée.</p>
          )}
        </div>

        <div className="builder-body">
          <dl className="facts">
            <Fact term="Départ prévu">{tour.plannedStartTime ? `${formatInstant(tour.plannedStartTime)}, ${formatTime(tour.plannedStartTime)}` : 'Non renseigné'}</Fact>
            {tour.actualStartTime && <Fact term="Début réel">{formatTimestamp(tour.actualStartTime)}</Fact>}
            <Fact term="Fin estimée">{tour.estimatedEndTime ? formatTime(tour.estimatedEndTime) : 'Non calculée'}</Fact>
            {tour.completedAt && <Fact term="Fin réelle">{formatTimestamp(tour.completedAt)}</Fact>}
            <Fact term="Durée">{formatMinutes(tour.totalTourDurationMinutes)}</Fact>
            <Fact term="Trajet">{formatMinutes(tour.totalTravelDurationMinutes)}, {formatNumber(tour.totalDistanceKm)} km</Fact>
            <Fact term="Quantité estimée">{formatKg(tour.totalQuantityKg)}</Fact>
            <Fact term="Quantité récoltée">{tour.totalActualQuantityKg != null ? formatKg(tour.totalActualQuantityKg) : 'Non renseignée'}</Fact>
            <Fact term="Déchargée aux pressoirs">{deliveredTotal(tour) != null ? formatKg(deliveredTotal(tour)) : 'Non renseignée'}</Fact>
          </dl>

          <h2>Arrêts ({tour.stops.length})</h2>
          <ol className="steps">
            {stopsInOrder(tour).map((stop) => {
              const sid = stopIdOf(stop)
              const status = stopStatusOf(stop)
              return (
                <li key={sid} className={`tl-stop-card ${stop.orchardId === selectedId ? 'chosen' : ''}`}>
                  <div className="tl-stop-head">
                    <span className="stop-number" aria-hidden="true">{stop.visitOrder}</span>
                    <div className="stop-main">
                      <div className="tl-stop-title">
                        <span className="step-name">{stop.orchardName ?? stop.orchardId}</span>
                        <span className={`tl-stop-badge ${status}`}>{STOP_STATUSES[status] ?? status}</span>
                      </div>
                      <span className="muted">
                        {stop.estimatedArrival && stop.estimatedDeparture ? `${formatTime(stop.estimatedArrival)} à ${formatTime(stop.estimatedDeparture)} · ` : ''}
                        Estimée : {formatKg(stop.estimatedQuantityKg)}
                      </span>
                    </div>
                  </div>

                  <div className="tl-stop-meta">
                    <span>
                      Récoltée : <strong>{stop.actualQuantityKg != null ? formatKg(stop.actualQuantityKg) : 'Non renseignée'}</strong>
                      {stop.quantityRecordedAt ? ` (saisie le ${formatTimestamp(stop.quantityRecordedAt)})` : ''}
                    </span>
                    {stop.startedAt && <span className="muted">Début : {formatTimestamp(stop.startedAt)}</span>}
                    {stop.completedAt && <span className="muted">Fin : {formatTimestamp(stop.completedAt)}</span>}
                    {stop.skippedAt && <span className="muted">Ignoré : {formatTimestamp(stop.skippedAt)}</span>}
                  </div>

                  {(canStartStop(tour, stop) || canCompleteStop(tour, stop) || canSkipStop(tour, stop)) && (
                    <div className="tl-stop-actions">
                      {canStartStop(tour, stop) && (
                        <button
                          className="button"
                          type="button"
                          disabled={actionState.busy}
                          onClick={() => runAction(() => startTourStop(tour.id, sid), `Récolte démarrée à ${stop.orchardName ?? 'cet arrêt'}.`)}
                        >
                          Démarrer
                        </button>
                      )}
                      {canCompleteStop(tour, stop) && (
                        <button
                          className="button"
                          type="button"
                          disabled={actionState.busy}
                          onClick={() => runAction(() => completeTourStop(tour.id, sid), `Récolte terminée à ${stop.orchardName ?? 'cet arrêt'}.`)}
                        >
                          Terminer
                        </button>
                      )}
                      {canSkipStop(tour, stop) && (
                        <button
                          className="button-quiet"
                          type="button"
                          disabled={actionState.busy}
                          onClick={() => runAction(() => skipTourStop(tour.id, sid), `Arrêt ignoré : ${stop.orchardName ?? ''}.`)}
                        >
                          Ignorer
                        </button>
                      )}
                    </div>
                  )}

                  {canRecordStopQuantity(tour, stop) && (
                    <QuantityForm
                      key={`${sid}-${stop.actualQuantityKg ?? 'none'}`}
                      id={`qty-${sid}`}
                      label={`Quantité récoltée (kg) pour ${stop.orchardName}`}
                      current={stop.actualQuantityKg}
                      busy={actionState.busy}
                      onSave={(qty) => runAction(
                        () => recordStopQuantity(tour.id, sid, qty),
                        `Quantité enregistrée pour ${stop.orchardName ?? 'cet arrêt'}.`,
                      )}
                    />
                  )}
                </li>
              )
            })}

            {tour.dropOffs.map((dropOff, index) => {
              const status = millStatusOf(dropOff)
              const position = index + 1
              return (
                <li key={`${dropOff.oilMillId}-${position}`} className={`tl-stop-card ${dropOff.oilMillId === selectedId ? 'chosen' : ''}`}>
                  <div className="tl-stop-head">
                    <svg className="step-mill" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                      <rect x="1" y="1" width="22" height="22" rx="7.5" fill="var(--blue)" />
                      <path d="M6.5 17v-6l3.2 2.2V11l3.2 2.2V8h4.6v9Z" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
                    </svg>
                    <div className="stop-main">
                      <div className="tl-stop-title">
                        <span className="step-name">{dropOff.oilMillName}</span>
                        <span className={`tl-stop-badge mill-${status}`}>{MILL_STATUSES[status]}</span>
                      </div>
                      <span className="muted">
                        {dropOff.estimatedArrival ? `Arrivée prévue à ${formatTime(dropOff.estimatedArrival)} · ` : ''}
                        Prévue : {formatKg(dropOff.allocatedQuantityKg)}
                      </span>
                    </div>
                  </div>

                  <div className="tl-stop-meta">
                    <span>Déchargée : <strong>{dropOff.deliveredQuantityKg != null ? formatKg(dropOff.deliveredQuantityKg) : 'Non renseignée'}</strong></span>
                    {dropOff.arrivedAt && <span className="muted">Arrivée : {formatTimestamp(dropOff.arrivedAt)}</span>}
                    {dropOff.deliveredAt && <span className="muted">Déchargement : {formatTimestamp(dropOff.deliveredAt)}</span>}
                  </div>

                  {canArriveAtMill(tour, index) && (
                    <div className="tl-stop-actions">
                      <button
                        className="button"
                        type="button"
                        disabled={actionState.busy}
                        onClick={() => runAction(() => arriveAtMill(tour.id, position), `Arrivée enregistrée à ${dropOff.oilMillName ?? 'ce pressoir'}.`)}
                      >
                        Arrivé au pressoir
                      </button>
                    </div>
                  )}

                  {canRecordDelivery(tour, dropOff) && (
                    <p className="muted">Reste à décharger : <strong>{formatKg(leftToUnload(tour, dropOff))}</strong></p>
                  )}
                  {canRecordDelivery(tour, dropOff) && (
                    <QuantityForm
                      key={`mill-${position}-${dropOff.deliveredQuantityKg ?? 'none'}`}
                      id={`delivered-${position}`}
                      label={`Quantité déchargée (kg) à ${dropOff.oilMillName}`}
                      current={dropOff.deliveredQuantityKg}
                      max={leftToUnload(tour, dropOff)}
                      busy={actionState.busy}
                      onSave={(qty) => runAction(
                        () => recordDelivery(tour.id, position, qty),
                        `Quantité déchargée enregistrée à ${dropOff.oilMillName ?? 'ce pressoir'}.`,
                      )}
                    />
                  )}
                </li>
              )
            })}
          </ol>

          <h2>Ressources</h2>
          <dl className="facts">
            <Fact term="Ouvriers">{tour.assignedWorkers?.map(({ fullName }) => fullName).join(', ') || 'Aucun'}</Fact>
            {equipmentTypes(tour.assignedEquipment ?? []).map((type) => (
              <Fact key={type} term={equipmentTypeLabel(type)}>
                {tour.assignedEquipment.filter((item) => item.type === type).map((item) => item.name || item.reference).join(', ')}
              </Fact>
            ))}
          </dl>
          {tour.notes && <p className="note">{tour.notes}</p>}
        </div>
      </aside>
      <PlanningMap
        single
        rows={places.rows}
        stopIds={stopIds}
        mills={places.mills}
        tourMillIds={millIds}
        route={places.route}
        selectedId={selectedId}
        selectedMillId={selectedId}
        onSelect={setSelectedId}
        onSelectMill={setSelectedId}
        onHover={() => {}}
      />
    </main>
  )
}
