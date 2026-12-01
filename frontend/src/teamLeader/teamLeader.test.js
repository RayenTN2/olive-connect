import { describe, expect, it } from 'vitest'
import { canLeadTours, canManageResources, canPlan, homeFor } from '../auth/roles.js'
import {
  canCompleteStop,
  canCompleteTour,
  canRecordStopQuantity,
  canSkipStop,
  canStartStop,
  canStartTour,
  stopIdOf,
  stopStatusOf,
  validateActualQuantity,
} from './helpers.js'

describe('Team Leader role permissions', () => {
  it('grants tour-leading only to TEAM_LEADER without altering ADMIN/planner/logistics', () => {
    expect(canLeadTours('TEAM_LEADER')).toBe(true)
    expect(canLeadTours('ADMIN')).toBe(false)
    expect(canLeadTours('COLLECTION_MANAGER')).toBe(false)
    expect(canPlan('TEAM_LEADER')).toBe(false)
    expect(canManageResources('TEAM_LEADER')).toBe(false)
    expect(homeFor('TEAM_LEADER')).toBe('/chef-equipe')
  })
})

describe('Team Leader tour and stop state transitions', () => {
  it('allows starting only CONFIRMED tours', () => {
    expect(canStartTour({ status: 'CONFIRMED' })).toBe(true)
    expect(canStartTour({ status: 'PLANNED' })).toBe(false)
    expect(canStartTour({ status: 'IN_PROGRESS' })).toBe(false)
  })

  it('allows completing tour only when IN_PROGRESS and every stop is COMPLETED or SKIPPED', () => {
    expect(canCompleteTour({ status: 'CONFIRMED', stops: [{ status: 'COMPLETED' }] })).toBe(false)
    expect(canCompleteTour({ status: 'IN_PROGRESS', stops: [{ status: 'PENDING' }] })).toBe(false)
    expect(canCompleteTour({ status: 'IN_PROGRESS', stops: [{ status: 'IN_PROGRESS' }] })).toBe(false)
    expect(canCompleteTour({ status: 'IN_PROGRESS', stops: [{ status: 'COMPLETED' }, { status: 'SKIPPED' }] })).toBe(true)
  })

  it('enforces valid stop transitions only during IN_PROGRESS tours', () => {
    const confirmedTour = { status: 'CONFIRMED' }
    const activeTour = { status: 'IN_PROGRESS' }

    expect(canStartStop(confirmedTour, { status: 'PENDING' })).toBe(false)
    expect(canStartStop(activeTour, { status: 'PENDING' })).toBe(true)
    expect(canStartStop(activeTour, { status: 'IN_PROGRESS' })).toBe(false)

    expect(canCompleteStop(activeTour, { status: 'IN_PROGRESS' })).toBe(true)
    expect(canCompleteStop(activeTour, { status: 'PENDING' })).toBe(false)

    expect(canSkipStop(activeTour, { status: 'PENDING' })).toBe(true)
    expect(canSkipStop(activeTour, { status: 'IN_PROGRESS' })).toBe(true)
    expect(canSkipStop(activeTour, { status: 'COMPLETED' })).toBe(false)
  })

  it('allows recording actual quantity only for COMPLETED stops in IN_PROGRESS tours', () => {
    const activeTour = { status: 'IN_PROGRESS' }
    expect(canRecordStopQuantity(activeTour, { status: 'COMPLETED' })).toBe(true)
    expect(canRecordStopQuantity(activeTour, { status: 'SKIPPED' })).toBe(false)
    expect(canRecordStopQuantity(activeTour, { status: 'IN_PROGRESS' })).toBe(false)
    expect(canRecordStopQuantity({ status: 'COMPLETED' }, { status: 'COMPLETED' })).toBe(false)
  })

  it('resolves legacy stop ids and statuses safely', () => {
    expect(stopIdOf({ id: 'stop-1', orchardId: 'o-1' })).toBe('stop-1')
    expect(stopIdOf({ orchardId: 'o-1', harvestRequestId: 'hr-1' })).toBe('o-1')
    expect(stopStatusOf({})).toBe('PENDING')
  })
})

describe('validateActualQuantity', () => {
  it('accepts zero and positive numbers, rejects empty or negative values', () => {
    expect(validateActualQuantity('0')).toEqual({ valid: true, value: 0 })
    expect(validateActualQuantity('460.5')).toEqual({ valid: true, value: 460.5 })
    expect(validateActualQuantity('460,5')).toEqual({ valid: true, value: 460.5 })
    expect(validateActualQuantity('')).toMatchObject({ valid: false })
    expect(validateActualQuantity('-10')).toMatchObject({ valid: false })
    expect(validateActualQuantity('abc')).toMatchObject({ valid: false })
  })
})
