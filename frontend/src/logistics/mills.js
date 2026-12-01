import { getOilMill } from '../api/planning.js'
import { rememberItem } from '../planning/useLoad.js'
import { GONE, logisticsError } from './save.js'

// Same limits as OilMillRequest
export const NAME_MAX = 120
export const ADDRESS_MAX = 255

// Same key and shape as the Collection Manager's mill page, so both spaces share what is known
export const loadMill = rememberItem('mill', async (id) => ({
  mill: await getOilMill(id).catch((failure) => {
    if (failure.status === 404) return null
    throw failure
  }),
}))

const toNumber = (text) => {
  const value = String(text ?? '').trim().replace(',', '.')
  return value === '' ? NaN : Number(value)
}

export const millValues = (mill) => ({
  name: mill?.name ?? '',
  address: mill?.address ?? '',
  capacity: mill ? String(mill.dailyCapacityKg) : '',
  latitude: mill?.latitude != null ? String(mill.latitude) : '',
  longitude: mill?.longitude != null ? String(mill.longitude) : '',
})

export function checkMill(values) {
  const errors = {}
  const name = values.name.trim()
  const capacity = toNumber(values.capacity)
  const latitude = toNumber(values.latitude)
  const longitude = toNumber(values.longitude)
  if (!name) errors.name = 'Saisissez le nom du pressoir.'
  else if (name.length > NAME_MAX) errors.name = `${NAME_MAX} caractères au plus.`
  if (values.address.trim().length > ADDRESS_MAX) errors.address = `${ADDRESS_MAX} caractères au plus.`
  if (!(capacity > 0)) errors.capacity = 'Saisissez une capacité supérieure à 0, en kg par jour.'
  if (!(Math.abs(latitude) <= 90) || !(Math.abs(longitude) <= 180)) errors.location = 'Placez le pressoir sur la carte.'
  return errors
}

// A blank address is stored as null by the backend
export const millBody = (values) => ({
  name: values.name.trim(),
  address: values.address.trim() || null,
  latitude: toNumber(values.latitude),
  longitude: toNumber(values.longitude),
  dailyCapacityKg: toNumber(values.capacity),
})

// The saved mill, when an answer was lost
export const sameMill = (body) => (mill) => mill.name === body.name && (mill.address ?? null) === body.address
  && mill.latitude === body.latitude && mill.longitude === body.longitude && mill.dailyCapacityKg === body.dailyCapacityKg

const REFUSALS = [
  [/^An oil mill with this name already exists|^This value is already in use/, 'Un pressoir porte déjà ce nom.'],
  [/^Oil mill not found/, GONE],
  [/^dailyCapacityKg:/, 'Saisissez une capacité supérieure à 0, en kg par jour.'],
]

export const millError = (failure) => REFUSALS.find(([pattern]) => pattern.test(failure?.message ?? ''))?.[1] ?? logisticsError(failure)
