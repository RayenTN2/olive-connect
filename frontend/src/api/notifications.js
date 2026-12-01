import { request } from '../auth/api.js'

export function getNotifications(unreadOnly = false) {
  const query = unreadOnly ? '?unreadOnly=true' : ''
  return request(`/api/notifications${query}`)
}

export const getUnreadCount = () => request('/api/notifications/unread-count')

export const markNotificationAsRead = (id) =>
  request(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' })

export const markAllNotificationsAsRead = () =>
  request('/api/notifications/read-all', { method: 'PATCH' })
