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
    // The stop is the tour's only one, so it is always its turn (order: see 'Route order and oil mills')
    const tourOf = (status, stop) => ({ status, stops: [stop] })
    const pending = { status: 'PENDING', visitOrder: 1 }
    const running = { status: 'IN_PROGRESS', visitOrder: 1 }
    const done = { status: 'COMPLETED', visitOrder: 1 }

    expect(canStartStop(tourOf('CONFIRMED', pending), pending)).toBe(false)
    expect(canStartStop(tourOf('IN_PROGRESS', pending), pending)).toBe(true)
    expect(canStartStop(tourOf('IN_PROGRESS', running), running)).toBe(false)

    expect(canCompleteStop(tourOf('IN_PROGRESS', running), running)).toBe(true)
    expect(canCompleteStop(tourOf('IN_PROGRESS', pending), pending)).toBe(false)

    expect(canSkipStop(tourOf('IN_PROGRESS', pending), pending)).toBe(true)
    expect(canSkipStop(tourOf('IN_PROGRESS', running), running)).toBe(true)
    expect(canSkipStop(tourOf('IN_PROGRESS', done), done)).toBe(false)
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

describe('Route order and oil mills', async () => {
  const { canArriveAtMill, canRecordDelivery, actionErrorText } = await import('./helpers.js')
  const { remainingRoute, deliveredTotal } = await import('../planning/progress.js')
  // Stored out of order on purpose: visitOrder decides
  const makeTour = () => ({
    status: 'IN_PROGRESS',
    stops: [
      { id: 's2', visitOrder: 2, status: 'PENDING', latitude: 0, longitude: 2 },
      { id: 's1', visitOrder: 1, status: 'PENDING', latitude: 0, longitude: 0 },
    ],
    dropOffs: [
      { oilMillId: 'm1', latitude: 0, longitude: 4 },
      { oilMillId: 'm2', latitude: 0, longitude: 6 },
    ],
    routeGeometry: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6]],
  })

  it('opens only the orchard whose turn it is', () => {
    const tour = makeTour()
    const [second, first] = tour.stops
    expect(canStartStop(tour, first)).toBe(true)
    expect(canStartStop(tour, second)).toBe(false)
    expect(canSkipStop(tour, second)).toBe(false)
    first.status = 'SKIPPED'
    expect(canStartStop(tour, second)).toBe(true)
  })

  it('opens the mills one by one after every orchard', () => {
    const tour = makeTour()
    expect(canArriveAtMill(tour, 0)).toBe(false)
    tour.stops.forEach((stop) => { stop.status = 'COMPLETED' })
    expect(canArriveAtMill(tour, 0)).toBe(true)
    expect(canArriveAtMill(tour, 1)).toBe(false)
    expect(canRecordDelivery(tour, tour.dropOffs[0])).toBe(false)
    tour.dropOffs[0].status = 'ARRIVED'
    expect(canRecordDelivery(tour, tour.dropOffs[0])).toBe(true)
    expect(canCompleteTour(tour)).toBe(false)
    Object.assign(tour.dropOffs[0], { status: 'DELIVERED', deliveredQuantityKg: 480 })
    Object.assign(tour.dropOffs[1], { status: 'DELIVERED', deliveredQuantityKg: 0 })
    expect(canCompleteTour(tour)).toBe(true)
    expect(deliveredTotal(tour)).toBe(480)
  })

  it('draws only the route still ahead', () => {
    const tour = makeTour()
    expect(remainingRoute(tour)).toHaveLength(7)
    tour.stops[1].status = 'IN_PROGRESS' // first orchard reached
    expect(remainingRoute(tour)[0]).toEqual([0, 0])
    tour.stops[1].status = 'COMPLETED'
    tour.stops[0].status = 'IN_PROGRESS'
    expect(remainingRoute(tour)[0]).toEqual([0, 2])
    tour.stops[0].status = 'COMPLETED'
    tour.dropOffs[0].status = 'ARRIVED'
    expect(remainingRoute(tour)).toEqual([[0, 4], [0, 5], [0, 6]])
    tour.dropOffs[1].status = 'ARRIVED'
    expect(remainingRoute(tour)).toEqual([])
  })

  it('says the order refusals in French', () => {
    expect(actionErrorText("Finish or skip the orchard 'Sfax North' before this one.")).toBe('Terminez ou ignorez d’abord le verger « Sfax North ».')
    expect(actionErrorText('Something else')).toBe('Something else')
  })
})

describe('Unloaded quantity never exceeds the harvest', async () => {
  const { actionErrorText } = await import('./helpers.js')
  const { leftToUnload } = await import('../planning/progress.js')
  const tour = {
    stops: [{ status: 'COMPLETED', actualQuantityKg: 400 }, { status: 'COMPLETED', actualQuantityKg: 400 }, { status: 'SKIPPED', actualQuantityKg: 300 }],
    dropOffs: [{ deliveredQuantityKg: 500 }, { deliveredQuantityKg: null }],
  }

  it('leaves what the other mills did not take; a skipped orchard gives nothing', () => {
    expect(leftToUnload(tour, tour.dropOffs[1])).toBe(300)
    expect(leftToUnload(tour, tour.dropOffs[0])).toBe(800) // its own figure is replaced on correction
  })

  it('refuses more than what is left before sending', () => {
    expect(validateActualQuantity('301', 300).valid).toBe(false)
    expect(validateActualQuantity('300', 300).valid).toBe(true)
  })

  it('explains the backend refusal in French', () => {
    expect(actionErrorText('Cannot unload more than was harvested: 800 kg harvested, 500 kg already unloaded, 300 kg left.'))
      .toBe('Vous ne pouvez pas décharger plus que ce qui a été récolté : 800 kg récoltés, 500 kg déjà déchargés, il reste 300 kg.')
  })
})
