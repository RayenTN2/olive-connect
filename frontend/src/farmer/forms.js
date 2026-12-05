import { logisticsError } from '../logistics/save.js'

// Same limits as the backend DTOs (RegisterOrchardRequest, CreateHarvestRequestDto, ReportMaturityRequest, ReportProblemRequest, RegisterRequest)
export const NOTES_MAX = 500
export const DESCRIPTION_MIN = 5
export const DESCRIPTION_MAX = 1000
export const PASSWORD_MIN = 6
export const EMAIL_PATTERN = /^\S+@\S+\.\S+$/

// Farmers write "2,5" as often as "2.5"; an empty field is not 0
export function decimal(text) {
  const clean = String(text ?? '').trim().replace(',', '.')
  return clean === '' ? NaN : Number(clean)
}

// "Chemlali, Chétoui, chemlali" → ['Chemlali', 'Chétoui']
export function varieties(text) {
  const seen = new Set()
  return String(text ?? '').split(/[,;\n]/).map((name) => name.trim()).filter((name) => {
    const key = name.toLocaleLowerCase('fr')
    if (!name || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export const orchardValues = (orchard) => ({
  name: orchard?.name ?? '',
  surface: orchard ? String(orchard.surfaceAreaHectares) : '',
  trees: orchard ? String(orchard.treeCount) : '',
  varieties: orchard?.oliveVarieties?.join(', ') ?? '',
  latitude: orchard ? String(orchard.latitude) : '',
  longitude: orchard ? String(orchard.longitude) : '',
})

const inRange = (value, limit) => Number.isFinite(value) && Math.abs(value) <= limit

export function checkOrchard(values) {
  const errors = {}
  const surface = decimal(values.surface)
  const trees = decimal(values.trees)
  if (!values.name.trim()) errors.name = 'Saisissez le nom du verger.'
  if (!(surface > 0)) errors.surface = 'Saisissez une surface supérieure à 0, en hectares.'
  if (!Number.isInteger(trees) || trees < 1) errors.trees = 'Saisissez un nombre entier d’arbres, au moins 1.'
  if (varieties(values.varieties).length === 0) errors.varieties = 'Saisissez au moins une variété.'
  if (!inRange(decimal(values.latitude), 90) || !inRange(decimal(values.longitude), 180)) errors.location = 'Placez le verger sur la carte ou utilisez votre position.'
  return errors
}

export const orchardBody = (values) => ({
  name: values.name.trim(),
  surfaceAreaHectares: decimal(values.surface),
  treeCount: decimal(values.trees),
  oliveVarieties: varieties(values.varieties),
  latitude: decimal(values.latitude),
  longitude: decimal(values.longitude),
})

// The saved orchard, when an answer was lost
export const sameOrchard = (body) => (orchard) => JSON.stringify(orchardBody(orchardValues(orchard))) === JSON.stringify(body)

export function checkRequest(values, today) {
  const errors = {}
  const quantity = decimal(values.quantity)
  if (!values.orchardId) errors.orchardId = 'Choisissez un verger.'
  if (values.requestType === 'PLANNED' && !values.preferredDate) errors.preferredDate = 'Choisissez la date souhaitée.'
  else if (values.preferredDate && values.preferredDate < today) errors.preferredDate = 'La date ne peut pas être passée.'
  if (!(quantity > 0)) errors.quantity = 'Saisissez la quantité estimée, en kg (plus de 0).'
  if (values.notes.length > NOTES_MAX) errors.notes = `${NOTES_MAX} caractères au plus.`
  return errors
}

export const requestBody = (values) => ({
  orchardId: values.orchardId,
  requestType: values.requestType,
  preferredDate: values.preferredDate || null,
  estimatedQuantityKg: decimal(values.quantity),
  notes: values.notes.trim() || null,
})

export function checkMaturity(values) {
  const errors = {}
  if (!values.orchardId) errors.orchardId = 'Choisissez un verger.'
  if (!values.maturityLevel) errors.maturityLevel = 'Choisissez le niveau de maturité.'
  if (values.notes.length > NOTES_MAX) errors.notes = `${NOTES_MAX} caractères au plus.`
  return errors
}

export function checkProblem(values) {
  const errors = {}
  const length = values.description.trim().length
  if (!values.orchardId) errors.orchardId = 'Choisissez un verger.'
  if (!values.problemType) errors.problemType = 'Choisissez le type de problème.'
  if (length < DESCRIPTION_MIN) errors.description = `Décrivez le problème en ${DESCRIPTION_MIN} caractères au moins.`
  else if (length > DESCRIPTION_MAX) errors.description = `${DESCRIPTION_MAX} caractères au plus.`
  return errors
}

export function checkAccount(values) {
  const errors = {}
  if (!values.fullName.trim()) errors.fullName = 'Saisissez votre nom complet.'
  if (!EMAIL_PATTERN.test(values.email.trim())) errors.email = values.email.trim() ? 'Cette adresse e-mail est incomplète. Exemple : nom@exemple.tn' : 'Saisissez votre adresse e-mail.'
  if (!values.phone.trim()) errors.phone = 'Saisissez votre numéro de téléphone.'
  if (!/^[0-9]{8}$/.test(values.cin.trim())) errors.cin = 'Le numéro de CIN compte exactement 8 chiffres.'
  Object.assign(errors, checkPassword(values))
  return errors
}

export function checkPassword({ password, confirm }) {
  const errors = {}
  if (password.length < PASSWORD_MIN) errors.password = `${PASSWORD_MIN} caractères au moins.`
  else if (confirm !== password) errors.confirm = 'Les deux mots de passe sont différents.'
  return errors
}

// The backend's English refusals, in French. Anything else falls back to the shared wording.
const REFUSALS = [
  [/active harvest request already exists/, 'Ce verger a déjà une demande de récolte en cours.'],
  [/Preferred date is required/, 'Choisissez la date souhaitée pour une récolte planifiée.'],
  [/cannot be in the past/, 'La date souhaitée ne peut pas être passée.'],
  [/Estimated quantity is required/, 'Saisissez la quantité estimée, en kg (plus de 0).'],
  [/harvest is IN_PROGRESS/, 'La récolte de ce verger est en cours : il ne peut pas être modifié pour l’instant.'],
  [/Email is already in use/, 'Un compte existe déjà avec cette adresse e-mail. Connectez-vous ou réinitialisez votre mot de passe.'],
  [/Invalid verification code/, 'Ce code est incorrect. Vérifiez le dernier e-mail reçu.'],
  [/code has expired/, 'Ce code a expiré. Demandez-en un nouveau.'],
  [/^User not found/, 'Aucun compte en attente n’existe pour cette adresse e-mail.'],
  [/CIN must be/, 'Le numéro de CIN compte exactement 8 chiffres.'],
  [/Invalid email format/, 'Cette adresse e-mail n’est pas valide.'],
]

export function farmerError(failure) {
  return REFUSALS.find(([pattern]) => pattern.test(failure?.message ?? ''))?.[1] ?? logisticsError(failure)
}
