import { useEffect, useRef } from 'react'
import { equipmentTypeLabel, equipmentTypes, formatInstant, formatKg, formatMinutes, formatNumber, formatTime, TOUR_STATUSES } from '../../planning/labels.js'
import { deliveredTotal, MILL_STATUSES, millStatusOf, stopsInOrder, stopStatusOf } from '../../planning/progress.js'
import { tunisDay } from '../../planning/tours.js'
import { useLoad } from '../../planning/useLoad.js'
import { loadWeather, weatherText } from '../../planning/weather.js'
import TourActions from './TourActions.jsx'
import { WeatherCredit } from './WeatherDays.jsx'
import './TourBuilder.css'
import './TourReview.css'

const at = (value) => formatTime(value)
const STOP_DONE = { IN_PROGRESS: 'En cours', COMPLETED: 'Terminé', SKIPPED: 'Ignoré' }

// What really happened at a place, once the team leader has acted there (real times, not estimates)
function Real({ children }) {
  return children ? <span className="step-real">{children}</span> : null
}

function stopReal(stop) {
  const status = stopStatusOf(stop)
  if (status === 'SKIPPED') return `Ignoré à ${at(stop.skippedAt)}`
  if (!stop.startedAt) return null
  const span = stop.completedAt ? `Réel ${at(stop.startedAt)} à ${at(stop.completedAt)}` : `Commencé à ${at(stop.startedAt)}`
  return `${STOP_DONE[status] ?? ''} · ${span}${stop.actualQuantityKg != null ? `, ${formatKg(stop.actualQuantityKg)} récoltés` : ''}`
}

const QUALITY = { GOOD: 'bonne', AVERAGE: 'moyenne', POOR: 'mauvaise' }

// The mill's answer, next to the team leader's figure
function millReception(dropOff) {
  if (dropOff.receptionStatus === 'REJECTED') return `Refusé par le pressoir : ${dropOff.rejectionReason}`
  if (dropOff.receptionStatus === 'RECEIVED') return `Réceptionné : ${formatKg(dropOff.receivedQuantityKg)}, qualité ${QUALITY[dropOff.quality] ?? 'non renseignée'}`
  return null
}

function millReal(dropOff) {
  const status = millStatusOf(dropOff)
  if (status === 'PENDING') return millReception(dropOff)
  const arrived = `${MILL_STATUSES[status]} · arrivée à ${at(dropOff.arrivedAt)}`
  const unloaded = dropOff.deliveredQuantityKg != null ? `${arrived}, ${formatKg(dropOff.deliveredQuantityKg)} déchargés` : arrived
  const reception = millReception(dropOff)
  return reception ? `${unloaded} · ${reception}` : unloaded
}

function Fact({ term, children }) {
  return <div><dt>{term}</dt><dd>{children}</dd></div>
}

const SITUATION = {
  PLANNED: 'Aucune ressource n’est réservée.', CONFIRMED: 'Les ressources sont réservées.', IN_PROGRESS: 'La tournée est en cours.',
  COMPLETED: 'La tournée est terminée.', CANCELLED: 'Cette tournée a été annulée.',
}

// saved: the tour as the backend returned it. Mounted with a key, so each new state starts fresh and takes the keyboard
export default function TourReview({ saved, notice, busy, error, back, onRefresh, leftover, onRemoveLeftover, actions, selectedId }) {
  const titleRef = useRef(null)
  const stepsRef = useRef(null)
  useEffect(() => titleRef.current.focus(), [])

  // The forecast of the tour's day at each orchard, when one is known (information only)
  const day = saved.plannedStartTime ? tunisDay(saved.plannedStartTime) : null
  const weather = useLoad(day, loadWeather)
  const dayWeather = (weather.data ?? []).filter((forecast) => forecast.day === day)
  const weatherAt = (orchardId) => dayWeather.find((forecast) => forecast.orchardId === orchardId)

  // A place chosen on the map: show its step
  useEffect(() => {
    if (selectedId) stepsRef.current.querySelector('.chosen')?.scrollIntoView({ block: 'nearest' })
  }, [selectedId])

  return (
    <aside className="builder review float-left" aria-label="Tournée enregistrée">
      <div className="builder-head">
        <div>
          {back}
          <h1 ref={titleRef} tabIndex={-1}>{saved.title}</h1>
          <p className="muted" role="status"><strong className={`tour-status ${saved.status}`}>{TOUR_STATUSES[saved.status]}</strong> {notice || SITUATION[saved.status]}</p>
        </div>
        <button className="button-quiet" type="button" aria-disabled={busy} onClick={onRefresh}>Actualiser</button>
      </div>
      <div className="builder-foot">
        {error && <p className="urgent" role="alert">{error}</p>}
        {leftover && (
          <div className="leaving" role="alert">
            <p>L’ancienne version du brouillon n’a pas pu être supprimée.</p>
            <button className="button-quiet" type="button" aria-disabled={busy} onClick={() => !busy && onRemoveLeftover()}>{busy ? 'Suppression…' : 'Réessayer la suppression'}</button>
          </div>
        )}
        <TourActions tour={saved} busy={busy} {...actions} />
      </div>
      <div className="builder-body">
        <dl className="facts">
          <Fact term="Départ">{saved.plannedStartTime ? `${formatInstant(saved.plannedStartTime)}, ${formatTime(saved.plannedStartTime)}` : 'Non renseigné'}</Fact>
          {saved.actualStartTime && <Fact term="Début réel">{`${formatInstant(saved.actualStartTime)}, ${formatTime(saved.actualStartTime)}`}</Fact>}
          <Fact term="Fin estimée">{saved.estimatedEndTime ? formatTime(saved.estimatedEndTime) : 'Non calculée'}</Fact>
          {saved.completedAt && <Fact term="Fin réelle">{`${formatInstant(saved.completedAt)}, ${formatTime(saved.completedAt)}`}</Fact>}
          <Fact term="Durée">{formatMinutes(saved.totalTourDurationMinutes)}</Fact>
          <Fact term="Récolte">{formatMinutes(saved.totalHarvestingDurationMinutes)}</Fact>
          <Fact term={saved.routeEstimated === false ? 'Itinéraire routier' : 'Trajet estimé'}>{formatMinutes(saved.totalTravelDurationMinutes)}, {formatNumber(saved.totalDistanceKm)} km</Fact>
          <Fact term="Quantité">{formatKg(saved.totalQuantityKg)}</Fact>
          {saved.totalActualQuantityKg != null && <Fact term="Récoltée">{formatKg(saved.totalActualQuantityKg)}</Fact>}
          {deliveredTotal(saved) != null && <Fact term="Déchargée aux pressoirs">{formatKg(deliveredTotal(saved))}</Fact>}
          <Fact term="Chef d’équipe">{saved.teamLeaderName ?? 'Non renseigné'}</Fact>
          {saved.cancellationReason && <Fact term="Motif d’annulation">{saved.cancellationReason}</Fact>}
        </dl>
        {saved.routeEstimated === true && <p className="notice">Le service de routes ne répondait pas : le trajet est une estimation en ligne droite. Distances et horaires peuvent être faux.</p>}
        {saved.routeEstimated == null && <p className="notice">Tournée enregistrée avant le calcul routier : le trajet est probablement une estimation en ligne droite.</p>}
        <p className="muted review-note">Trajet dans l’ordre que vous avez choisi. Le déchargement au pressoir n’est pas compté dans la fin estimée.</p>

        <h2>Étapes</h2>
        <ol className="steps" ref={stepsRef}>
          {stopsInOrder(saved).map((stop) => (
            <li key={stop.orchardId} className={stop.orchardId === selectedId ? 'chosen' : undefined}>
              <span className="stop-number" aria-hidden="true">{stop.visitOrder}</span>
              <span className="stop-main">
                <span className="step-name">{stop.orchardName}</span>
                <span className="muted">{stop.estimatedArrival && stop.estimatedDeparture ? `Prévu ${formatTime(stop.estimatedArrival)} à ${formatTime(stop.estimatedDeparture)}, ` : ''}{formatKg(stop.estimatedQuantityKg)}</span>
                {weatherAt(stop.orchardId) && <span className="step-weather">Météo prévue : {weatherText(weatherAt(stop.orchardId))}</span>}
                <Real>{stopReal(stop)}</Real>
              </span>
            </li>
          ))}
          {saved.dropOffs.map((dropOff, index) => (
            <li key={`${dropOff.oilMillId}-${index}`} className={dropOff.oilMillId === selectedId ? 'chosen' : undefined}>
              <svg className="step-mill" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><rect x="1" y="1" width="22" height="22" rx="7.5" fill="var(--blue)" /><path d="M6.5 17v-6l3.2 2.2V11l3.2 2.2V8h4.6v9Z" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>
              <span className="stop-main">
                <span className="step-name">{dropOff.oilMillName}</span>
                <span className="muted">{dropOff.estimatedArrival ? `Arrivée prévue à ${formatTime(dropOff.estimatedArrival)}, ` : ''}{formatKg(dropOff.allocatedQuantityKg)}</span>
                <Real>{millReal(dropOff)}</Real>
              </span>
            </li>
          ))}
        </ol>
        {dayWeather.some((forecast) => stopsInOrder(saved).some((stop) => stop.orchardId === forecast.orchardId)) && <WeatherCredit forecasts={dayWeather} />}

        <h2>Ressources</h2>
        <dl className="facts">
          <Fact term="Ouvriers">{saved.assignedWorkers.map(({ fullName }) => fullName).join(', ') || 'Aucun'}</Fact>
          {equipmentTypes(saved.assignedEquipment).map((type) => (
            <Fact key={type} term={equipmentTypeLabel(type)}>
              {saved.assignedEquipment.filter((item) => item.type === type).map((item) => item.name || item.reference).join(', ')}
            </Fact>
          ))}
        </dl>
        {saved.notes && <p className="note">{saved.notes}</p>}
      </div>
    </aside>
  )
}
