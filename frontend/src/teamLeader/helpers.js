export const STOP_STATUSES = {
  PENDING: 'En attente',
  IN_PROGRESS: 'En cours',
  COMPLETED: 'Terminé',
  SKIPPED: 'Ignoré',
}

export const stopIdOf = (stop) => stop.id ?? stop.orchardId ?? stop.harvestRequestId
export const stopStatusOf = (stop) => stop.status ?? 'PENDING'

export function canStartTour(tour) {
  return tour?.status === 'CONFIRMED'
}

export function canCompleteTour(tour) {
  if (tour?.status !== 'IN_PROGRESS') return false
  const stops = tour.stops ?? []
  return stops.every((stop) => {
    const status = stopStatusOf(stop)
    return status === 'COMPLETED' || status === 'SKIPPED'
  })
}

export function canStartStop(tour, stop) {
  return tour?.status === 'IN_PROGRESS' && stopStatusOf(stop) === 'PENDING'
}

export function canCompleteStop(tour, stop) {
  return tour?.status === 'IN_PROGRESS' && stopStatusOf(stop) === 'IN_PROGRESS'
}

export function canSkipStop(tour, stop) {
  if (tour?.status !== 'IN_PROGRESS') return false
  const status = stopStatusOf(stop)
  return status === 'PENDING' || status === 'IN_PROGRESS'
}

export function canRecordStopQuantity(tour, stop) {
  return tour?.status === 'IN_PROGRESS' && stopStatusOf(stop) === 'COMPLETED'
}

export function validateActualQuantity(rawValue) {
  const trimmed = String(rawValue ?? '').trim()
  if (!trimmed) return { valid: false, error: 'Veuillez saisir une quantité.' }
  const parsed = Number(trimmed.replace(',', '.'))
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { valid: false, error: 'La quantité récoltée doit être un nombre positif ou nul.' }
  }
  return { valid: true, value: parsed }
}
