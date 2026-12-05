import { canFarm, canLeadTours, canPlan } from '../auth/roles.js'

export const NOTIFICATION_TYPES = {
  HARVEST_REQUEST_APPROVED: 'Demande acceptée',
  HARVEST_REQUEST_REJECTED: 'Demande refusée',
  COLLECTION_SCHEDULED: 'Collecte planifiée',
  TOUR_CANCELLED: 'Tournée annulée',
  TOUR_ASSIGNED: 'Tournée assignée',
  TOUR_UNASSIGNED: 'Tournée retirée',
  TOUR_STARTED: 'Tournée démarrée',
  TOUR_COMPLETED: 'Tournée terminée',
  HARVEST_STARTED: 'Récolte démarrée',
  HARVEST_COMPLETED: 'Récolte terminée',
  HARVEST_SKIPPED: 'Arrêt ignoré',
  STOP_STARTED: 'Récolte commencée',
  STOP_COMPLETED: 'Récolte terminée',
  STOP_SKIPPED: 'Arrêt ignoré',
  STOP_QUANTITY_RECORDED: 'Quantité récoltée',
  MILL_ARRIVED: 'Arrivée au pressoir',
  MILL_DELIVERED: 'Déchargement au pressoir',
  MILL_RECEIVED: 'Livraison réceptionnée',
  MILL_REJECTED: 'Livraison refusée',
  MILL_CAPACITY_LOWERED: 'Capacité du pressoir réduite',
  FIELD_ALERT_CREATED: 'Nouvelle alerte terrain',
  FIELD_ALERT_UPDATED: 'Alerte terrain mise à jour',
}

export function notificationTargetPath(notification, role) {
  const { referenceType, referenceId } = notification ?? {}
  if (!referenceId) return null

  if (canFarm(role)) {
    // A farmer has no tour page: a collection is followed through its request
    if (referenceType === 'HARVEST_REQUEST') return `/agriculteur/demandes/${encodeURIComponent(referenceId)}`
    if (referenceType === 'ORCHARD') return `/agriculteur/vergers/${encodeURIComponent(referenceId)}`
    if (referenceType === 'COLLECTION_TOUR') return '/agriculteur/demandes'
    if (referenceType === 'PROBLEM_REPORT') return '/agriculteur/signalements?onglet=problemes'
    return null
  }
  if (referenceType === 'COLLECTION_TOUR') {
    if (canPlan(role)) return `/tournees/${encodeURIComponent(referenceId)}`
    if (canLeadTours(role)) return `/chef-equipe/tournees/${encodeURIComponent(referenceId)}`
    return null
  }
  if (referenceType === 'HARVEST_REQUEST' && canPlan(role)) {
    return `/demandes/${encodeURIComponent(referenceId)}`
  }
  if (referenceType === 'OIL_MILL' && canPlan(role)) return `/pressoirs/${encodeURIComponent(referenceId)}`
  if (referenceType === 'PROBLEM_REPORT' && canPlan(role)) {
    return `/signalements/${encodeURIComponent(referenceId)}`
  }
  return null
}
