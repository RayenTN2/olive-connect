export const STOP_STATUSES = {
  PENDING: 'En attente',
  IN_PROGRESS: 'En cours',
  COMPLETED: 'Terminé',
  SKIPPED: 'Ignoré',
}

import { isPassed, millStatusOf, nextMillIndex, nextStop, stopStatusOf } from '../planning/progress.js'

export { MILL_STATUSES, millStatusOf, stopStatusOf } from '../planning/progress.js'

export const stopIdOf = (stop) => stop.id ?? stop.orchardId ?? stop.harvestRequestId

export function canStartTour(tour) {
  return tour?.status === 'CONFIRMED'
}

export function canCompleteTour(tour) {
  if (tour?.status !== 'IN_PROGRESS') return false
  return (tour.stops ?? []).every(isPassed) && nextMillIndex(tour) === -1
}

// Orchards are done in visit order (CollectionTourService.requireTurn)
const isTurnOf = (tour, stop) => nextStop(tour) === stop

export function canStartStop(tour, stop) {
  return tour?.status === 'IN_PROGRESS' && stopStatusOf(stop) === 'PENDING' && isTurnOf(tour, stop)
}

export function canCompleteStop(tour, stop) {
  return tour?.status === 'IN_PROGRESS' && stopStatusOf(stop) === 'IN_PROGRESS'
}

export function canSkipStop(tour, stop) {
  if (tour?.status !== 'IN_PROGRESS') return false
  const status = stopStatusOf(stop)
  return (status === 'PENDING' || status === 'IN_PROGRESS') && isTurnOf(tour, stop)
}

// A mill is reached once every orchard is done and every earlier mill is unloaded. index: 0 for the first mill
export function canArriveAtMill(tour, index) {
  return tour?.status === 'IN_PROGRESS' && nextStop(tour) === undefined && nextMillIndex(tour) === index
    && millStatusOf(tour.dropOffs[index]) === 'PENDING'
}

// The unloaded quantity, also corrected later while the tour runs
export function canRecordDelivery(tour, dropOff) {
  return tour?.status === 'IN_PROGRESS' && millStatusOf(dropOff) !== 'PENDING'
}

// The backend's English refusals, in French; anything else keeps the backend's text
const REFUSALS = [
  [/^Finish or skip the orchard '(.*)' before this one/, (name) => `Terminez ou ignorez d’abord le verger « ${name} ».`],
  [/^Finish or skip every orchard before going to an oil mill/, () => 'Terminez ou ignorez chaque verger avant d’aller au pressoir.'],
  [/^Record the quantity unloaded at '(.*)' before going/, (name) => `Enregistrez d’abord la quantité déchargée à « ${name} ».`],
  [/^Record the quantity unloaded at every oil mill/, () => 'Enregistrez la quantité déchargée à chaque pressoir avant de terminer la tournée.'],
  [/^Record the harvested quantity at '(.*)' before going/, (name) => `Enregistrez d’abord la quantité récoltée à « ${name} ».`],
  [/^Cannot unload more than was harvested: ([\d.,]+) kg harvested, ([\d.,]+) kg already unloaded, ([\d.,]+) kg left/,
    (harvested, unloaded, left) => `Vous ne pouvez pas décharger plus que ce qui a été récolté : ${harvested} kg récoltés, ${unloaded} kg déjà déchargés, il reste ${left} kg.`],
  [/^The harvested total cannot fall below what was already unloaded: ([\d.,]+) kg/,
    (unloaded) => `La quantité récoltée ne peut pas être inférieure à ce qui est déjà déchargé (${unloaded} kg).`],
  [/^Arrive at the oil mill before/, () => 'Indiquez d’abord votre arrivée au pressoir.'],
  [/^The team has already arrived at this oil mill/, () => 'Votre arrivée à ce pressoir est déjà enregistrée.'],
]

export function actionErrorText(message) {
  for (const [pattern, text] of REFUSALS) {
    const found = pattern.exec(message ?? '')
    if (found) return text(...found.slice(1))
  }
  return message
}

export function canRecordStopQuantity(tour, stop) {
  return tour?.status === 'IN_PROGRESS' && stopStatusOf(stop) === 'COMPLETED'
}

// max: the most that may be entered (kg left to unload), or undefined
export function validateActualQuantity(rawValue, max) {
  const trimmed = String(rawValue ?? '').trim()
  if (!trimmed) return { valid: false, error: 'Veuillez saisir une quantité.' }
  const parsed = Number(trimmed.replace(',', '.'))
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { valid: false, error: 'La quantité récoltée doit être un nombre positif ou nul.' }
  }
  if (max != null && parsed > max + 0.5) {
    return { valid: false, error: `Il reste ${String(Math.round(max * 10) / 10).replace('.', ',')} kg à décharger : vous ne pouvez pas en déclarer plus.` }
  }
  return { valid: true, value: parsed }
}
