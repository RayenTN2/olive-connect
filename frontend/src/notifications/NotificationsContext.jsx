import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getUnreadCount } from '../api/notifications.js'
import { useAuth } from '../auth/AuthContext.jsx'

const POLL_INTERVAL_MS = 30000
const NotificationsContext = createContext({
  unreadCount: 0,
  refreshUnreadCount: async () => {},
  setUnreadCount: () => {},
})

export function NotificationsProvider({ children }) {
  const { status } = useAuth()
  const signedIn = status === 'authenticated'
  const [rawUnreadCount, setRawUnreadCount] = useState(0)

  const refreshUnreadCount = useCallback(async () => {
    if (!signedIn) return
    try {
      const data = await getUnreadCount()
      setRawUnreadCount(data?.unreadCount ?? 0)
    } catch {
      // Keep last known count on transient polling failures
    }
  }, [signedIn])

  useEffect(() => {
    if (!signedIn) return undefined
    let active = true
    getUnreadCount()
      .then((data) => { if (active) setRawUnreadCount(data?.unreadCount ?? 0) })
      .catch(() => {})
    const timer = setInterval(refreshUnreadCount, POLL_INTERVAL_MS)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [signedIn, refreshUnreadCount])

  const unreadCount = signedIn ? rawUnreadCount : 0
  const value = useMemo(
    () => ({ unreadCount, refreshUnreadCount, setUnreadCount: setRawUnreadCount }),
    [unreadCount, refreshUnreadCount],
  )

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function useNotifications() {
  return useContext(NotificationsContext)
}
