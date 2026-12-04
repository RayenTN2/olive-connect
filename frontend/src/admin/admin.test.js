import { describe, expect, it } from 'vitest'
import { canAdminister, canManageResources, canPlan } from '../auth/roles.js'
import { adminError, checkRole, checkStaff, staffBody, staffValues, unlinked } from './admin.js'

const staff = { ...staffValues, fullName: 'Karim Test', email: 'karim@olive.tn', phone: '20000000', cin: '01234567', password: 'secret1', role: 'TEAM_LEADER' }

describe('admin space', () => {
  it('is the admin’s only space: it plans nothing and manages no resources', () => {
    expect(canAdminister('ADMIN')).toBe(true)
    expect(canPlan('ADMIN')).toBe(false)
    expect(canManageResources('ADMIN')).toBe(false)
  })

  it('checks a staff account like CreateStaffRequest, with a mill for a mill manager', () => {
    expect(checkStaff(staff)).toEqual({})
    expect(checkStaff({ ...staff, cin: '123', password: 'abc' })).toHaveProperty('cin')
    expect(checkStaff({ ...staff, role: 'MILL_MANAGER' })).toEqual({ oilMillId: 'Choisissez le pressoir de ce responsable.' })
    expect(checkRole({ role: '' })).toHaveProperty('role')
  })

  it('sends a mill only for a mill manager', () => {
    expect(staffBody({ ...staff, oilMillId: 'm1' }).oilMillId).toBeNull()
    expect(staffBody({ ...staff, role: 'MILL_MANAGER', oilMillId: 'm1' }).oilMillId).toBe('m1')
  })

  it('spots a mill manager without a mill', () => {
    expect(unlinked({ role: 'MILL_MANAGER', oilMillId: null })).toBe(true)
    expect(unlinked({ role: 'MILL_MANAGER', oilMillId: 'm1' })).toBe(false)
    expect(unlinked({ role: 'TEAM_LEADER' })).toBe(false)
  })

  it('says the backend refusals in French', () => {
    expect(adminError({ status: 400, message: 'Email address is already in use: karim@olive.tn' })).toBe('Un compte existe déjà avec cette adresse e-mail.')
    expect(adminError({ status: 403, message: 'Administrators cannot suspend their own account.' })).toBe('Vous ne pouvez pas suspendre votre propre compte.')
  })
})
