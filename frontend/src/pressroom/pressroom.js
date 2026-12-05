import { getCapacity, getDeliveries, getMyMill } from '../api/pressroom.js'
import { GONE, logisticsError } from '../logistics/save.js'
import { isUncertain } from '../planning/saveErrors.js'
import { rememberItem, rememberList } from '../planning/useLoad.js'

// MillDeliveryResponse.Situation
export const SITUATIONS = { EXPECTED: 'Attendues', IN_TRANSIT: 'En route', ARRIVED: 'À réceptionner', RECEIVED: 'Réceptionnées', REJECTED: 'Refusées' }
export const SITUATION = { EXPECTED: 'Attendue', IN_TRANSIT: 'En route', ARRIVED: 'À réceptionner', RECEIVED: 'Réceptionnée', REJECTED: 'Refusée' }
// The badge colours of the shared status chips
export const SITUATION_CHIP = { EXPECTED: 'CONFIRMED', IN_TRANSIT: 'IN_PROGRESS', ARRIVED: 'PENDING', RECEIVED: 'COMPLETED', REJECTED: 'REJECTED' }
export const QUALITIES = { GOOD: 'Bonne', AVERAGE: 'Moyenne', POOR: 'Mauvaise' }
export const NOTE_MAX = 500

// A delivery the mill can weigh: arrived, or already answered (a correction)
export const canAnswer = (delivery) => ['ARRIVED', 'RECEIVED', 'REJECTED'].includes(delivery.situation)

export const addDays = (day, count) => new Date(Date.parse(`${day}T00:00:00Z`) + count * 86_400_000).toISOString().slice(0, 10)
export const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)

// null mill = the account is linked to no mill (the backend answers 400 with this message)
export const loadMyMill = rememberList('pressroom-mill', async () => {
  try {
    return { mill: await getMyMill() }
  } catch (failure) {
    if (/not linked to an oil mill/.test(failure.message)) return { mill: null }
    throw failure
  }
})
// key: "from|to"
export const loadDeliveries = rememberItem('pressroom-deliveries', (key) => getDeliveries(...key.split('|')))
export const loadCapacity = rememberItem('pressroom-capacity', (key) => getCapacity(...key.split('|')))

const toNumber = (text) => {
  const value = String(text ?? '').trim().replace(',', '.')
  return value === '' ? NaN : Number(value)
}

// Same limits as ReceiveDeliveryRequest / RejectDeliveryRequest
export function checkReception({ weight, quality, note }) {
  const errors = {}
  if (!(toNumber(weight) >= 0)) errors.weight = 'Saisissez le poids reçu, en kg (0 ou plus).'
  if (!quality) errors.quality = 'Choisissez la qualité.'
  if (note.length > NOTE_MAX) errors.note = `${NOTE_MAX} caractères au plus.`
  return errors
}
export const receptionBody = ({ weight, quality, note }) => ({ receivedQuantityKg: toNumber(weight), quality, qualityNote: note.trim() || null })

export function checkRefusal({ reason }) {
  if (!reason.trim()) return { reason: 'Indiquez le motif du refus.' }
  return reason.length > NOTE_MAX ? { reason: `${NOTE_MAX} caractères au plus.` } : {}
}

// Available kg typed for a day: a number between 0 and the maximum, else an error text
export function checkCapacity(text, maximumKg) {
  const value = toNumber(text)
  if (!(value >= 0)) return { error: 'Saisissez une quantité en kg (0 ou plus).' }
  if (value > maximumKg) return { error: `Le pressoir ne peut pas recevoir plus que son maximum (${String(maximumKg).replace('.', ',')} kg).` }
  return { value }
}

const REFUSALS = [
  [/not arrived at the mill yet/, 'L’équipe n’est pas encore arrivée au pressoir.'],
  [/goes to another oil mill/, 'Cette livraison est destinée à un autre pressoir.'],
  [/not linked to an oil mill/, 'Votre compte n’est relié à aucun pressoir. Demandez à un administrateur.'],
  [/cannot exceed the mill's maximum of ([\d.,]+) kg/, (kg) => `Le pressoir ne peut pas recevoir plus que son maximum (${kg} kg).`],
  [/past day cannot be changed/, 'Un jour passé ne peut plus être modifié.'],
  [/^Delivery not found|^Collection tour not found/, GONE],
]

export function pressroomError(failure) {
  for (const [pattern, text] of REFUSALS) {
    const found = pattern.exec(failure?.message ?? '')
    if (found) return typeof text === 'function' ? text(found[1]) : text
  }
  // Weighing and capacity answers replace values: sending the same again counts once
  if (isUncertain(failure?.status)) return 'Le serveur n’a pas répondu. Vous pouvez renvoyer : la même saisie ne sera comptée qu’une fois.'
  return logisticsError(failure)
}
