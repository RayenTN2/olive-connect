import { request } from '../auth/api.js'

// The mill manager's own mill (PressroomController): the backend takes the mill from the account
const BASE = '/api/pressroom'
const range = (from, to) => new URLSearchParams({ from, to })
const delivery = (tourId, position) => `${BASE}/deliveries/${encodeURIComponent(tourId)}/${position}`

export const getMyMill = () => request(`${BASE}/mill`)
export const getDeliveries = (from, to) => request(`${BASE}/deliveries?${range(from, to)}`)
export const receiveDelivery = (tourId, position, body) => request(`${delivery(tourId, position)}/receive`, { method: 'PATCH', body })
export const rejectDelivery = (tourId, position, reason) => request(`${delivery(tourId, position)}/reject`, { method: 'PATCH', body: { reason } })
export const getCapacity = (from, to) => request(`${BASE}/capacity?${range(from, to)}`)
export const setCapacity = (day, availableKg) => request(`${BASE}/capacity/${day}`, { method: 'PUT', body: { availableKg } })
