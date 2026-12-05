import { describe, expect, it } from 'vitest'
import { addDays, canAnswer, checkCapacity, checkRefusal, checkReception, daysBetween, pressroomError, receptionBody } from './pressroom.js'

describe('mill manager rules', () => {
  it('counts days on the calendar', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(daysBetween('2026-12-01', '2026-12-15')).toBe(14)
  })

  it('weighs only what has arrived, and lets an answer be corrected', () => {
    expect(['EXPECTED', 'IN_TRANSIT', 'ARRIVED', 'RECEIVED', 'REJECTED'].map((situation) => canAnswer({ situation }))).toEqual([false, false, true, true, true])
  })

  it('checks a reception like ReceiveDeliveryRequest, French decimals included', () => {
    expect(checkReception({ weight: '', quality: '', note: '' })).toHaveProperty('weight')
    expect(checkReception({ weight: '0', quality: '', note: '' })).toEqual({ quality: 'Choisissez la qualité.' })
    expect(receptionBody({ weight: '765,5', quality: 'GOOD', note: '  ' })).toEqual({ receivedQuantityKg: 765.5, quality: 'GOOD', qualityNote: null })
    expect(checkRefusal({ reason: '  ' })).toHaveProperty('reason')
  })

  it('keeps the capacity between 0 and the maximum', () => {
    expect(checkCapacity('5000', 5000)).toEqual({ value: 5000 })
    expect(checkCapacity('5001', 5000).error).toMatch(/maximum/)
    expect(checkCapacity('-1', 5000).error).toBeTruthy()
  })

  it('says the backend refusals in French, and that resending is safe', () => {
    expect(pressroomError({ status: 400, message: 'The team has not arrived at the mill yet.' })).toBe('L’équipe n’est pas encore arrivée au pressoir.')
    expect(pressroomError({ status: 400, message: "Available capacity cannot exceed the mill's maximum of 5000 kg." })).toBe('Le pressoir ne peut pas recevoir plus que son maximum (5000 kg).')
    expect(pressroomError({ status: 0, message: '' })).toMatch(/renvoyer/)
  })
})
