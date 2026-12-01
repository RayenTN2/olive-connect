import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import { roleLabel } from '../auth/roles.js'
import Brand from '../components/Brand.jsx'
import { useNotifications } from '../notifications/NotificationsContext.jsx'

// Temporary landing page until the role spaces exist
export default function SignedInPage() {
  const { user, logout } = useAuth()
  const { unreadCount } = useNotifications()
  return (
    <main className="signed-in">
      <Brand />
      <h1>Connexion réussie</h1>
      <p>{user.fullName}, {roleLabel(user.role)}</p>
      <Link className="button-quiet" to="/notifications">
        Notifications{unreadCount > 0 ? ` (${unreadCount})` : ''}
      </Link>
      <button className="button" type="button" onClick={logout}>Se déconnecter</button>
    </main>
  )
}
