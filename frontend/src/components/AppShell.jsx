import { useSyncExternalStore } from 'react'
import { NavLink } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import { canFarm, roleLabel } from '../auth/roles.js'
import { retryStale, staleIds, subscribe } from '../planning/cache.js'
import { usePlanning } from '../planning/PlanningContext.jsx'
import Brand from './Brand.jsx'
import NotificationsBell from './NotificationsBell.jsx'
import './AppShell.css'

// Only pages that exist. icon: paths of a 20 x 20 drawing
const PLANNING_PAGES = [
  { path: '/tableau-de-bord', label: 'Tableau de bord', icon: 'M3 3h6v8H3Zm8 0h6v5h-6Zm0 7h6v7h-6Zm-8 3h6v4H3Z' },
  { path: '/planification', label: 'Planification', icon: 'M7.5 3 2.5 5v12l5-2 5 2 5-2V3l-5 2-5-2Zm0 0v12m5-10v12' },
  { path: '/demandes', label: 'Demandes', icon: 'M6.5 4H4v13.5h12V4h-2.5M7 2.5h6V6H7Zm0 7h6m-6 3.5h4' },
  { path: '/tournees', label: 'Tournées', icon: 'M2 4.5h9.5v9H2Zm9.5 3h3.2l2.8 3v3h-6ZM5.5 16.5a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2Zm9 0a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2Z' },
  { path: '/signalements', label: 'Signalements', icon: 'M10 3 18 16.5H2Zm0 5v4m0 2.2v.1' },
  { path: '/ressources', label: 'Ressources', icon: 'M7 9.5a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6Zm-5 7c0-3 2-5 5-5s5 2 5 5m1-7.2a2.5 2.5 0 1 0-1.2-4.7M15 11.9c1.9.6 3 2.3 3 4.6' },
  { path: '/pressoirs', label: 'Pressoirs', icon: 'M3 17V8l4.5 3V8l4.5 3V4h5v13Zm3.5-3.5h1m3.5 0h1' },
]
const DASHBOARD = PLANNING_PAGES[0].icon
const LOGISTICS_PAGES = [
  { path: '/logistique/tableau-de-bord', label: 'Tableau de bord', icon: DASHBOARD },
  { path: '/logistique/calendrier', label: 'Calendrier', icon: 'M3 4.5h14V17H3Zm0 4h14M6.5 2.5v4m7-4v4' },
  { path: '/logistique/ouvriers', label: 'Ouvriers', icon: PLANNING_PAGES[5].icon },
  { path: '/logistique/equipements', label: 'Équipements', icon: 'M2.5 12.5h3m5 0h3V8h-3L9 3.5H4.5v9M13.5 8h2.5v2M4.5 16.8a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8Zm10.5 0a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8Z' },
  { path: '/logistique/pressoirs', label: 'Pressoirs', icon: PLANNING_PAGES[6].icon },
]
const TEAM_LEADER_PAGES = [
  { path: '/chef-equipe/tournees', label: 'Mes tournées', icon: PLANNING_PAGES[3].icon },
]
const FARMER_PAGES = [
  { path: '/agriculteur', label: 'Accueil', icon: 'M3 9.5 10 3.5l7 6V17h-4.5v-5h-5v5H3Z', end: true },
  { path: '/agriculteur/vergers', label: 'Vergers', icon: 'M10 17.5v-6m0 0c-3.3 0-5.5-2.2-5.5-5S6.7 2.5 10 2.5s5.5 1.7 5.5 4-2.2 5-5.5 5Zm-3 6h6' },
  { path: '/agriculteur/demandes', label: 'Demandes', icon: PLANNING_PAGES[2].icon },
  { path: '/agriculteur/signalements', label: 'Signalements', icon: PLANNING_PAGES[4].icon },
]
const PRESSROOM_PAGES = [
  { path: '/pressoir', label: 'Accueil', icon: 'M3 9.5 10 3.5l7 6V17h-4.5v-5h-5v5H3Z', end: true },
  { path: '/pressoir/livraisons', label: 'Livraisons', icon: PLANNING_PAGES[3].icon },
  { path: '/pressoir/capacite', label: 'Capacité', icon: 'M3 17V8l4.5 3V8l4.5 3V4h5v13Zm3.5-3.5h1m3.5 0h1' },
]
const ADMIN_PAGES = [
  { path: '/admin', label: 'Tableau de bord', icon: DASHBOARD, end: true },
  { path: '/admin/comptes', label: 'Comptes', icon: PLANNING_PAGES[5].icon },
  { path: '/admin/inscriptions', label: 'Inscriptions', icon: 'M10 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 7.5c0-3.3 2.4-5.5 6-5.5M13 14.5l2 2 3.5-4' },
  { path: '/admin/imports', label: 'Imports', icon: 'M10 3v9m-3.5-3.5L10 12l3.5-3.5M4 13v3h12v-3' },
]

const words = (name) => (name ?? '').trim().split(/\s+/).filter(Boolean)
const initials = (name) => words(name).slice(0, 2).map((word) => word[0].toUpperCase()).join('')
// "Rayen Ben Yahia" fits the narrow menu as "Rayen B."
const shortName = (name) => { const [first, second] = words(name); return second ? `${first} ${second[0].toUpperCase()}.` : first ?? '' }

function StaleNotice() {
  const count = useSyncExternalStore(subscribe, () => staleIds().length)
  if (count === 0) return null
  return <div className="stale" role="status">Données non actualisées.<button className="button-quiet" type="button" onClick={retryStale}>Réessayer</button></div>
}

export default function AppShell({ children }) {
  const { user, logout } = useAuth()
  const tour = usePlanning()?.tour // no planning for the Logistics Manager
  const isFarmer = canFarm(user.role)
  // One role, one space
  const SPACES = { FARMER: FARMER_PAGES, MILL_MANAGER: PRESSROOM_PAGES, TEAM_LEADER: TEAM_LEADER_PAGES, LOGISTICS_MANAGER: LOGISTICS_PAGES, COLLECTION_MANAGER: PLANNING_PAGES, ADMIN: ADMIN_PAGES }
  const pages = SPACES[user.role] ?? []
  return (
    <div className={isFarmer ? 'shell phone-ready' : 'shell'}>
      <header className="menu">
        <Brand />
        <nav aria-label="Navigation principale">
          {pages.map(({ path, label, icon, end }) => (
            <NavLink key={path} to={path} end={end}>
              <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={icon} /></svg>
              <span>{label}</span>
              {path === '/planification' && tour && <span className="unsaved"><span className="visually-hidden">, tournée non enregistrée</span></span>}
            </NavLink>
          ))}
        </nav>
        <div className="account">
          <span className="account-avatar" aria-hidden="true">{initials(user.fullName)}</span>
          <span className="account-name" title={user.fullName}>{shortName(user.fullName)}</span>
          <span className="account-role">{roleLabel(user.role)}</span>
          <span className="visually-hidden">{user.fullName}</span>
        </div>
        <button className="menu-logout" type="button" onClick={logout} title="Se déconnecter">
          <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d="M8 3.5H4.5v13H8m4-9.5 3.5 3-3.5 3m3.5-3H8" /></svg>
          <span>Déconnexion</span>
        </button>
      </header>
      {children}
      <NotificationsBell />
      <StaleNotice />
    </div>
  )
}
