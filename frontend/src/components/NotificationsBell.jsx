import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { getNotifications, markAllNotificationsAsRead, markNotificationAsRead } from '../api/notifications.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { loadErrorMessage } from '../auth/messages.js'
import { NOTIFICATION_TYPES, notificationTargetPath } from '../notifications/helpers.js'
import { useNotifications } from '../notifications/NotificationsContext.jsx'
import { formatInstant, formatTime } from '../planning/labels.js'

const BELL = 'M10 3a4.5 4.5 0 0 0-4.5 4.5c0 3.2-1.3 4.5-2 5.2h13c-.7-.7-2-2-2-5.2A4.5 4.5 0 0 0 10 3Zm-1.8 12a2 2 0 0 0 3.6 0'
const SHOWN = 8

// The bell at the top right: the latest notifications in a panel, the full list on /notifications
export default function NotificationsBell() {
  const { user } = useAuth()
  const { unreadCount, setUnreadCount } = useNotifications()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef(null)
  const button = useRef(null)
  const [openedOn, setOpenedOn] = useState(pathname)

  // A new page closes the panel
  if (open && openedOn !== pathname) setOpen(false)

  useEffect(() => {
    if (!open) return undefined
    let active = true
    getNotifications()
      .then((data) => { if (active) { setItems(data); setError(''); setUnreadCount(data.filter((item) => !item.read).length) } })
      .catch((failure) => { if (active) setError(loadErrorMessage(failure.status)) })
    const outside = (event) => { if (!box.current?.contains(event.target)) setOpen(false) }
    const escape = (event) => { if (event.key === 'Escape') { setOpen(false); button.current?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { active = false; document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [open, setUnreadCount])

  async function openItem(item) {
    const target = notificationTargetPath(item, user?.role)
    if (!item.read) {
      try {
        const updated = await markNotificationAsRead(item.id)
        setItems((list) => list.map((one) => (one.id === item.id ? updated : one)))
        setUnreadCount((count) => Math.max(0, count - 1))
      } catch (failure) {
        setError(failure.message || loadErrorMessage(failure.status))
        return
      }
    }
    if (target) navigate(target)
  }

  async function readAll() {
    setBusy(true)
    try {
      await markAllNotificationsAsRead()
      setItems((list) => list?.map((item) => ({ ...item, read: true })))
      setUnreadCount(0)
    } catch (failure) {
      setError(failure.message || loadErrorMessage(failure.status))
    } finally {
      setBusy(false)
    }
  }

  const latest = items?.slice(0, SHOWN)
  return (
    <div className="top-bell" ref={box}>
      <button
        ref={button}
        className={open ? 'bell-button open' : 'bell-button'}
        type="button"
        aria-expanded={open}
        aria-controls="notifications-panel"
        onClick={() => { setOpenedOn(pathname); setOpen(!open) }}
      >
        <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={BELL} /></svg>
        <span className="visually-hidden">Notifications{unreadCount > 0 ? `, ${unreadCount} non lues` : ''}</span>
        {unreadCount > 0 && <span className="bell-count" aria-hidden="true">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      {open && (
        <section className="bell-panel" id="notifications-panel" aria-label="Notifications">
          <div className="bell-head">
            <h2>Notifications</h2>
            <button className="button-quiet" type="button" disabled={busy || unreadCount === 0} onClick={readAll}>Tout marquer comme lu</button>
          </div>
          {error && <p className="bell-note urgent" role="alert">{error}</p>}
          {!error && !items && <div className="bell-note" role="status">{[1, 2, 3].map((n) => <div className="skeleton" key={n} />)}<span className="visually-hidden">Chargement des notifications</span></div>}
          {latest?.length === 0 && <p className="bell-note muted">Aucune notification pour le moment.</p>}
          {latest?.length > 0 && (
            <ul className="bell-list">
              {latest.map((item) => (
                <li key={item.id}>
                  <button className={item.read ? 'bell-item' : 'bell-item unread'} type="button" onClick={() => openItem(item)}>
                    <span className="bell-meta">
                      <span>{NOTIFICATION_TYPES[item.type] ?? item.type}</span>
                      {item.createdAt && <span>{formatInstant(item.createdAt)}, {formatTime(item.createdAt)}</span>}
                    </span>
                    <strong>{item.title}</strong>
                    {item.message && <span className="bell-message">{item.message}</span>}
                    {!item.read && <span className="visually-hidden">, non lue</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Link className="bell-all" to="/notifications">Voir toutes les notifications</Link>
        </section>
      )}
    </div>
  )
}
