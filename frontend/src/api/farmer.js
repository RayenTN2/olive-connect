import { publicPost, request } from '../auth/api.js'

// Everything a FARMER may call (OrchardController, HarvestRequestController, MaturityReportController, ProblemReportController)
export const getMyOrchards = () => request('/api/orchards/my-orchards')
export const createOrchard = (body) => request('/api/orchards', { method: 'POST', body })
export const updateOrchard = (id, body) => request(`/api/orchards/${encodeURIComponent(id)}`, { method: 'PUT', body })

export const getMyRequests = () => request('/api/harvest-requests/my-requests')
export const createHarvestRequest = (body) => request('/api/harvest-requests', { method: 'POST', body })

export const getMyMaturityReports = () => request('/api/maturity-reports/my-reports')
export const reportMaturity = (body) => request('/api/maturity-reports', { method: 'POST', body })

export const getMyProblems = () => request('/api/problem-reports/my-reports')
export const reportProblem = (body) => request('/api/problem-reports', { method: 'POST', body })

// AuthController. The backend accepts only FARMER from a visitor
export const register = ({ fullName, email, phone, cin, password }) => publicPost('/api/auth/register', { fullName, email, phone, cin, password, role: 'FARMER' })
export const verifyEmail = (email, code) => publicPost('/api/auth/verify', { email, code })
export const forgotPassword = (email) => publicPost('/api/auth/forgot-password', { email })
// reset-password checks the code itself, so /verify-reset-code (email in the address) is not needed
export const resetPassword = (email, code, newPassword) => publicPost('/api/auth/reset-password', { email, code, newPassword })
