import { request } from '../auth/api.js'

const basePath = '/api/team-leader/tours'
const tourPath = (tourId) => `${basePath}/${encodeURIComponent(tourId)}`
const stopPath = (tourId, stopId) => `${tourPath(tourId)}/stops/${encodeURIComponent(stopId)}`

export function getAssignedTours(status) {
  const query = status ? `?status=${encodeURIComponent(status)}` : ''
  return request(`${basePath}${query}`)
}

export const getAssignedTour = (tourId) => request(tourPath(tourId))
export const startAssignedTour = (tourId) => request(`${tourPath(tourId)}/start`, { method: 'PATCH' })
export const completeAssignedTour = (tourId) => request(`${tourPath(tourId)}/complete`, { method: 'PATCH' })

export const startTourStop = (tourId, stopId) => request(`${stopPath(tourId, stopId)}/start`, { method: 'PATCH' })
export const completeTourStop = (tourId, stopId) => request(`${stopPath(tourId, stopId)}/complete`, { method: 'PATCH' })
export const skipTourStop = (tourId, stopId) => request(`${stopPath(tourId, stopId)}/skip`, { method: 'PATCH' })

export const recordStopQuantity = (tourId, stopId, actualQuantityKg) =>
  request(`${stopPath(tourId, stopId)}/quantity`, { method: 'PATCH', body: { actualQuantityKg } })

// position: 1 for the first oil mill of the tour
const millPath = (tourId, position) => `${tourPath(tourId)}/drop-offs/${position}`
export const arriveAtMill = (tourId, position) => request(`${millPath(tourId, position)}/arrive`, { method: 'PATCH' })
export const recordDelivery = (tourId, position, deliveredQuantityKg) =>
  request(`${millPath(tourId, position)}/deliver`, { method: 'PATCH', body: { deliveredQuantityKg } })
