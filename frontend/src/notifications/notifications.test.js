import { describe, expect, it } from 'vitest'
import { NOTIFICATION_TYPES, notificationTargetPath } from './helpers.js'

describe('notificationTargetPath', () => {
  it('routes COLLECTION_TOUR to the right space per role without inventing routes', () => {
    const tourNotif = { referenceType: 'COLLECTION_TOUR', referenceId: 'tour-1' }
    expect(notificationTargetPath(tourNotif, 'COLLECTION_MANAGER')).toBe('/tournees/tour-1')
    expect(notificationTargetPath(tourNotif, 'ADMIN')).toBe('/tournees/tour-1')
    expect(notificationTargetPath(tourNotif, 'TEAM_LEADER')).toBe('/chef-equipe/tournees/tour-1')
    expect(notificationTargetPath(tourNotif, 'FARMER')).toBeNull()
  })

  it('routes HARVEST_REQUEST and PROBLEM_REPORT only for planners/admins', () => {
    expect(notificationTargetPath({ referenceType: 'HARVEST_REQUEST', referenceId: 'hr-1' }, 'COLLECTION_MANAGER'))
      .toBe('/demandes/hr-1')
    expect(notificationTargetPath({ referenceType: 'HARVEST_REQUEST', referenceId: 'hr-1' }, 'FARMER'))
      .toBeNull()
    expect(notificationTargetPath({ referenceType: 'PROBLEM_REPORT', referenceId: 'pr-1' }, 'COLLECTION_MANAGER'))
      .toBe('/signalements/pr-1')
    expect(notificationTargetPath({ referenceType: 'ORCHARD', referenceId: 'o-1' }, 'FARMER'))
      .toBeNull()
  })

  it('returns null when referenceId is missing', () => {
    expect(notificationTargetPath({ referenceType: 'COLLECTION_TOUR' }, 'COLLECTION_MANAGER')).toBeNull()
  })

  it('defines French labels for all notification types', () => {
    expect(Object.keys(NOTIFICATION_TYPES).length).toBeGreaterThanOrEqual(13)
    expect(NOTIFICATION_TYPES.COLLECTION_SCHEDULED).toBe('Collecte planifiée')
  })
})
