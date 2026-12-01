import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../api/notifications.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { loadErrorMessage } from '../auth/messages.js'
import FilterCounts from '../components/FilterCounts.jsx'
import { NOTIFICATION_TYPES, notificationTargetPath } from '../notifications/helpers.js'
import { useNotifications } from '../notifications/NotificationsContext.jsx'
import { formatInstant, formatTime } from '../planning/labels.js'
import './PlanningPage.css'
import './NotificationsPage.css'

const POLL_INTERVAL_MS = 30000
const FILTER_LABELS = { UNREAD: 'Non lues' }

export default function NotificationsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { unreadCount, setUnreadCount } = useNotifications()
  const [filter, setFilter] = useState('')
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)

  const unreadOnly = filter === 'UNREAD'

  const load = useCallback(async () => {
    setError('')
    try {
      const data = await getNotifications(unreadOnly)
      setItems(data)
      if (!unreadOnly) {
        setUnreadCount(data.filter((item) => !item.read).length)
      } else {
        setUnreadCount(data.length)
      }
    } catch (failure) {
      setError(loadErrorMessage(failure.status))
    }
  }, [unreadOnly, setUnreadCount])

  useEffect(() => {
    let active = true
    getNotifications(unreadOnly)
      .then((data) => {
        if (!active) return
        setError('')
        setItems(data)
        setUnreadCount(unreadOnly ? data.length : data.filter((item) => !item.read).length)
      })
      .catch((failure) => {
        if (active) setError(loadErrorMessage(failure.status))
      })
    const timer = setInterval(() => {
      getNotifications(unreadOnly)
        .then((data) => {
          if (!active) return
          setItems(data)
          setUnreadCount(unreadOnly ? data.length : data.filter((item) => !item.read).length)
        })
        .catch(() => {})
    }, POLL_INTERVAL_MS)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [unreadOnly, setUnreadCount])

  async function handleMarkRead(notification) {
    if (busy || notification.read) return
    setBusy(true)
    setActionError('')
    try {
      const updated = await markNotificationAsRead(notification.id)
      setItems((prev) => {
        if (!prev) return prev
        return unreadOnly
          ? prev.filter((item) => item.id !== notification.id)
          : prev.map((item) => (item.id === notification.id ? updated : item))
      })
      setUnreadCount((count) => Math.max(0, count - 1))
    } catch (failure) {
      setActionError(failure.message || loadErrorMessage(failure.status))
    } finally {
      setBusy(false)
    }
  }

  async function handleMarkAllRead() {
    if (busy || unreadCount === 0) return
    setBusy(true)
    setActionError('')
    try {
      await markAllNotificationsAsRead()
      const now = new Date().toISOString()
      setItems((prev) => {
        if (!prev) return prev
        return unreadOnly ? [] : prev.map((item) => (item.read ? item : { ...item, read: true, readAt: now }))
      })
      setUnreadCount(0)
    } catch (failure) {
      setActionError(failure.message || loadErrorMessage(failure.status))
    } finally {
      setBusy(false)
    }
  }

  async function handleOpen(notification) {
    const target = notificationTargetPath(notification, user?.role)
    if (!notification.read) {
      await handleMarkRead(notification)
    }
    if (target) {
      navigate(target)
    }
  }

  const totalCount = items && !unreadOnly ? items.length : undefined
  const counts = items ? { UNREAD: unreadOnly ? items.length : unreadCount } : null

  return (
    <main className="page">
      <div className="page-head">
        <h1>Notifications</h1>
        <button className="button-quiet" type="button" disabled={busy} onClick={load}>Actualiser</button>
        <button
          className="button"
          type="button"
          disabled={busy || unreadCount === 0}
          onClick={handleMarkAllRead}
        >
          Tout marquer comme lu
        </button>
      </div>

      <FilterCounts
        allLabel="Toutes"
        labels={FILTER_LABELS}
        total={totalCount ?? '–'}
        counts={counts}
        value={filter}
        onChange={(next) => setFilter(filter === next ? '' : next)}
      />

      {actionError && <p className="urgent" role="alert">{actionError}</p>}

      {error && (
        <div className="notice" role="alert">
          <p>{error}</p>
          <button className="button-quiet" type="button" onClick={load}>Réessayer</button>
        </div>
      )}

      {!error && !items && (
        <div className="loading" role="status">
          <span className="visually-hidden">Chargement des notifications</span>
          {[1, 2, 3].map((n) => <div className="skeleton" key={n} />)}
        </div>
      )}

      {items?.length === 0 && (
        <div className="empty">
          <p>{unreadOnly ? 'Aucune notification non lue.' : 'Aucune notification pour le moment.'}</p>
          {unreadOnly && (
            <button className="button-quiet" type="button" onClick={() => setFilter('')}>
              Voir toutes les notifications
            </button>
          )}
        </div>
      )}

      {items?.length > 0 && (
        <ul className="notif-list">
          {items.map((item) => {
            const target = notificationTargetPath(item, user?.role)
            return (
              <li key={item.id} className={`notif-card ${item.read ? '' : 'unread'}`}>
                <div className="notif-main">
                  <div className="notif-meta">
                    {!item.read && <span className="notif-dot" aria-label="Non lue" />}
                    <span className="notif-type">{NOTIFICATION_TYPES[item.type] ?? item.type}</span>
                    {item.createdAt && (
                      <span className="muted">{`${formatInstant(item.createdAt)}, ${formatTime(item.createdAt)}`}</span>
                    )}
                  </div>
                  {target ? (
                    <button className="notif-link" type="button" onClick={() => handleOpen(item)}>
                      {item.title}
                    </button>
                  ) : (
                    <h2 className="notif-title">{item.title}</h2>
                  )}
                  <p className="notif-message">{item.message}</p>
                </div>
                <div className="notif-actions">
                  {!item.read && (
                    <button
                      className="button-quiet"
                      type="button"
                      disabled={busy}
                      onClick={() => handleMarkRead(item)}
                    >
                      Marquer comme lu
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
