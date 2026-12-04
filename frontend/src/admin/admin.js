import { getPendingFarmers, getUsers } from '../api/admin.js'
import { EMAIL_PATTERN, PASSWORD_MIN } from '../farmer/forms.js'
import { GONE, logisticsError } from '../logistics/save.js'
import { rememberList } from '../planning/useLoad.js'

export const loadUsers = rememberList('admin-users', () => getUsers())
export const loadPending = rememberList('admin-pending', () => getPendingFarmers())

// entity/AccountStatus
export const STATUSES = { ACTIVE: 'Actif', PENDING_APPROVAL: 'En attente', SUSPENDED: 'Suspendu', REJECTED: 'Refusé' }
// The badge colours of the shared status chips
export const STATUS_CHIP = { ACTIVE: 'APPROVED', PENDING_APPROVAL: 'PENDING', SUSPENDED: 'CANCELLED', REJECTED: 'REJECTED' }

// Roles an admin gives (farmers register themselves; VISITOR is not an account)
export const STAFF_ROLES = ['COLLECTION_MANAGER', 'LOGISTICS_MANAGER', 'TEAM_LEADER', 'MILL_MANAGER', 'ADMIN']
export const ALL_ROLES = ['FARMER', ...STAFF_ROLES]

// A mill manager without a mill can't open its space
export const unlinked = (user) => user.role === 'MILL_MANAGER' && !user.oilMillId

export const staffValues = { fullName: '', email: '', phone: '', cin: '', password: '', role: '', oilMillId: '' }

// Same limits as CreateStaffRequest, plus a mill for a mill manager (AdminUserService)
export function checkStaff(values) {
  const errors = {}
  if (!values.fullName.trim()) errors.fullName = 'Saisissez le nom complet.'
  if (!EMAIL_PATTERN.test(values.email.trim())) errors.email = values.email.trim() ? 'Cette adresse e-mail est incomplète. Exemple : nom@exemple.tn' : 'Saisissez l’adresse e-mail.'
  if (!values.phone.trim()) errors.phone = 'Saisissez le numéro de téléphone.'
  if (!/^[0-9]{8}$/.test(values.cin.trim())) errors.cin = 'Le numéro de CIN compte exactement 8 chiffres.'
  if (values.password.length < PASSWORD_MIN) errors.password = `${PASSWORD_MIN} caractères au moins.`
  Object.assign(errors, checkRole(values))
  return errors
}

export function checkRole({ role, oilMillId }) {
  if (!role) return { role: 'Choisissez le rôle.' }
  return role === 'MILL_MANAGER' && !oilMillId ? { oilMillId: 'Choisissez le pressoir de ce responsable.' } : {}
}

export const staffBody = (values) => ({
  fullName: values.fullName.trim(),
  email: values.email.trim(),
  phone: values.phone.trim(),
  cin: values.cin.trim(),
  password: values.password,
  role: values.role,
  oilMillId: values.role === 'MILL_MANAGER' ? values.oilMillId : null,
})

const REFUSALS = [
  [/Email address is already in use/, 'Un compte existe déjà avec cette adresse e-mail.'],
  [/must be linked to an oil mill/, 'Choisissez le pressoir de ce responsable.'],
  [/^Oil mill not found/, 'Ce pressoir n’existe plus. Choisissez-en un autre.'],
  [/cannot suspend their own account/, 'Vous ne pouvez pas suspendre votre propre compte.'],
  [/cannot remove their own ADMIN role/, 'Vous ne pouvez pas retirer votre propre rôle d’administrateur.'],
  [/cannot be used for farmers/, 'Les agriculteurs s’inscrivent eux-mêmes depuis la page d’inscription.'],
  [/email address is not verified/, 'Cette personne n’a pas encore vérifié son adresse e-mail.'],
  [/^cin:/, 'Le numéro de CIN compte exactement 8 chiffres.'],
  [/^User not found/, GONE],
]

export const adminError = (failure) => REFUSALS.find(([pattern]) => pattern.test(failure?.message ?? ''))?.[1] ?? logisticsError(failure)
