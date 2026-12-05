import { request } from '../auth/api.js'

// AdminUserController (ADMIN only)
const BASE = '/api/admin/users'
const user = (id) => `${BASE}/${encodeURIComponent(id)}`

export const getUsers = () => request(BASE)
export const getPendingFarmers = () => request(`${BASE}/pending`)
export const approveFarmer = (id) => request(`${user(id)}/approve`, { method: 'PATCH' })
export const rejectFarmer = (id, rejectionReason) => request(`${user(id)}/reject`, { method: 'PATCH', body: { rejectionReason } })
export const createStaff = (body) => request(`${BASE}/staff`, { method: 'POST', body })
export const changeRole = (id, role, oilMillId) => request(`${user(id)}/role`, { method: 'PATCH', body: { role, oilMillId } })
export const changeStatus = (id, status) => request(`${user(id)}/status`, { method: 'PATCH', body: { status } })
