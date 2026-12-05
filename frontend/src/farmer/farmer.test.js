import { describe, expect, it } from 'vitest'
import { checkAccount, checkOrchard, checkProblem, checkRequest, decimal, farmerError, orchardBody, orchardValues, requestBody, sameOrchard, varieties } from './forms.js'
import { activeRequestOf, canEditOrchard, firstName } from './lists.js'

const orchard = { id: 'o1', name: 'Oliveraie Nord', surfaceAreaHectares: 2.5, treeCount: 120, oliveVarieties: ['Chemlali', 'Chétoui'], latitude: 34.74, longitude: 10.76, harvestStatus: 'IDLE' }
const filled = { name: 'Nord', surface: '2,5', trees: '120', varieties: 'Chemlali, chemlali ; Chétoui', latitude: '34.7', longitude: '10.7' }
const request = { orchardId: 'o1', requestType: 'PLANNED', preferredDate: '2026-12-10', quantity: '800', notes: '' }

describe('orchard form', () => {
  it('reads French decimals and an empty field as missing', () => {
    expect(decimal('2,5')).toBe(2.5)
    expect(decimal('  ')).toBeNaN()
  })

  it('keeps each variety once, whatever its case', () => expect(varieties(filled.varieties)).toEqual(['Chemlali', 'Chétoui']))

  it('accepts a complete orchard and builds the backend body', () => {
    expect(checkOrchard(filled)).toEqual({})
    expect(orchardBody(filled)).toEqual({ name: 'Nord', surfaceAreaHectares: 2.5, treeCount: 120, oliveVarieties: ['Chemlali', 'Chétoui'], latitude: 34.7, longitude: 10.7 })
  })

  it('refuses what the backend refuses', () => {
    const errors = checkOrchard({ name: ' ', surface: '0', trees: '1,5', varieties: ' , ', latitude: '', longitude: '10' })
    expect(Object.keys(errors).sort()).toEqual(['location', 'name', 'surface', 'trees', 'varieties'])
  })

  it('finds the saved orchard after a lost answer', () => {
    const body = orchardBody(orchardValues(orchard))
    expect(sameOrchard(body)(orchard)).toBe(true)
    expect(sameOrchard({ ...body, treeCount: 121 })(orchard)).toBe(false)
  })

  it('cannot be edited during a harvest', () => {
    expect(canEditOrchard(orchard)).toBe(true)
    expect(canEditOrchard({ ...orchard, harvestStatus: 'IN_PROGRESS' })).toBe(false)
  })
})

describe('harvest request form', () => {
  const today = '2026-12-01'
  it('needs a date for a planned harvest only', () => {
    expect(checkRequest({ ...request, preferredDate: '' }, today)).toHaveProperty('preferredDate')
    expect(checkRequest({ ...request, requestType: 'URGENT', preferredDate: '' }, today)).toEqual({})
  })

  it('refuses a past date and a quantity of 0', () => {
    expect(checkRequest({ ...request, preferredDate: '2026-11-30' }, today)).toHaveProperty('preferredDate')
    expect(checkRequest({ ...request, quantity: '0' }, today)).toHaveProperty('quantity')
    expect(checkRequest({ ...request, quantity: ' ' }, today)).toHaveProperty('quantity') // required: a tour is planned from it
    expect(checkRequest(request, today)).toEqual({}) // today itself is allowed
  })

  it('sends the quantity, and null for what is left empty', () => {
    expect(requestBody({ ...request, requestType: 'URGENT', preferredDate: '', quantity: '1200,5', notes: '  ' }))
      .toEqual({ orchardId: 'o1', requestType: 'URGENT', preferredDate: null, estimatedQuantityKg: 1200.5, notes: null })
  })

  it('knows the orchard already has a request on its way', () => {
    const requests = [{ orchardId: 'o1', status: 'REJECTED' }, { orchardId: 'o1', status: 'SCHEDULED', id: 'r2' }]
    expect(activeRequestOf(requests, 'o1').id).toBe('r2')
    expect(activeRequestOf([{ orchardId: 'o1', status: 'COMPLETED' }], 'o1')).toBeUndefined()
  })
})

describe('other forms', () => {
  it('needs a problem description of 5 characters', () => {
    expect(checkProblem({ orchardId: 'o1', problemType: 'DISEASE', description: ' abcd ' })).toHaveProperty('description')
    expect(checkProblem({ orchardId: 'o1', problemType: 'DISEASE', description: 'abcde' })).toEqual({})
  })

  it('checks the sign-up like the backend, plus the repeated password', () => {
    const account = { fullName: 'Ahmed Ben Ali', email: 'a@b.tn', phone: '20 000 000', cin: '01234567', password: 'secret', confirm: 'secret' }
    expect(checkAccount(account)).toEqual({})
    expect(Object.keys(checkAccount({ ...account, cin: '1234567', password: 'abc' }))).toEqual(['cin', 'password'])
    expect(checkAccount({ ...account, confirm: 'secreT' })).toHaveProperty('confirm')
  })

  it('greets by the first name', () => expect(firstName('  Ahmed Ben Ali')).toBe('Ahmed'))
})

describe('backend refusals in French', () => {
  it.each([
    ['An active harvest request already exists for this orchard.', 'Ce verger a déjà une demande de récolte en cours.'],
    ['Cannot modify orchard characteristics while a harvest is IN_PROGRESS.', 'La récolte de ce verger est en cours : il ne peut pas être modifié pour l’instant.'],
    ['preferredDate: Preferred date cannot be in the past', 'La date souhaitée ne peut pas être passée.'],
    ['Email is already in use!', 'Un compte existe déjà avec cette adresse e-mail. Connectez-vous ou réinitialisez votre mot de passe.'],
    ['Verification code has expired.', 'Ce code a expiré. Demandez-en un nouveau.'],
  ])('%s', (message, text) => expect(farmerError({ status: 400, message })).toBe(text))

  it('falls back to the shared wording', () => expect(farmerError({ status: 403, message: 'Access denied' })).toBe('Votre compte ne peut pas faire cette action.'))
})
