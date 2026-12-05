import { getMyMaturityReports, getMyOrchards, getMyProblems, getMyRequests } from '../api/farmer.js'
import { REQUEST_STATUSES } from '../planning/labels.js'
import { rememberList } from '../planning/useLoad.js'

export const loadOrchards = rememberList('farmer-orchards', () => getMyOrchards())
export const loadRequests = rememberList('farmer-requests', () => getMyRequests())
export const loadMaturity = rememberList('farmer-maturity', () => getMyMaturityReports())
export const loadProblems = rememberList('farmer-problems', () => getMyProblems())

// entity/OrchardHarvestStatus
export const ORCHARD_STATES = {
  IDLE: 'Pas de récolte demandée', REQUESTED: 'Récolte demandée', SCHEDULED: 'Collecte planifiée', IN_PROGRESS: 'Récolte en cours', HARVESTED: 'Récolté',
}

// Seen from the farmer: "À valider" is the manager's word
export const MY_REQUEST_STATUSES = { ...REQUEST_STATUSES, PENDING: 'En attente' }

// What each status means for the farmer. The backend gives no tour date to a farmer, so none is promised
export const REQUEST_MEANING = {
  PENDING: 'La coopérative n’a pas encore examiné votre demande.',
  APPROVED: 'Votre demande est acceptée. Elle sera ajoutée à une tournée de collecte.',
  SCHEDULED: 'Une tournée de collecte est prévue pour ce verger. Vous serez notifié quand la récolte commencera.',
  IN_PROGRESS: 'L’équipe de récolte est sur votre verger.',
  COMPLETED: 'La récolte est terminée.',
  REJECTED: 'La coopérative a refusé cette demande. Vous pouvez en envoyer une nouvelle.',
  CANCELLED: 'Cette demande est annulée.',
}

// The normal road of a request (HarvestRequestService, CollectionTourService)
export const REQUEST_STEPS = ['PENDING', 'APPROVED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED']

// Same list as HarvestRequestService.ACTIVE_STATUSES: one such request per orchard
const ACTIVE = new Set(['PENDING', 'APPROVED', 'SCHEDULED', 'IN_PROGRESS'])
export const isActive = (request) => ACTIVE.has(request.status)
export const activeRequestOf = (requests, orchardId) => (requests ?? []).find((request) => request.orchardId === orchardId && isActive(request))

// OrchardService.updateOrchard refuses during a harvest
export const canEditOrchard = (orchard) => orchard.harvestStatus !== 'IN_PROGRESS'

export const newestFirst = (field) => (a, b) => (Date.parse(b[field]) || 0) - (Date.parse(a[field]) || 0)
export const byName = (a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'fr')

// "Ahmed Ben Ali" → "Ahmed"
export const firstName = (fullName) => String(fullName ?? '').trim().split(/\s+/)[0] ?? ''

export const formatCoordinates = (latitude, longitude) => `${Number(latitude).toFixed(5).replace('.', ',')} · ${Number(longitude).toFixed(5).replace('.', ',')}`
