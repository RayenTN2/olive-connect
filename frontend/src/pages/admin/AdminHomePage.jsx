import { Link } from 'react-router'
import { loadPending, loadUsers, STAFF_ROLES, STATUS_CHIP, STATUSES, unlinked } from '../../admin/admin.js'
import { roleLabel } from '../../auth/roles.js'
import Bars from '../../components/Bars.jsx'
import Figure from '../../components/Figure.jsx'
import Ring from '../../components/Ring.jsx'
import { LoadError, Skeleton } from '../../components/logistics/parts.jsx'
import { useLoad } from '../../planning/useLoad.js'
import '../PlanningPage.css' // shared pieces: notices, loading, facts
import '../ToursPage.css'
import '../DashboardPage.css'
import './Admin.css'

const STATUS_COLORS = { ACTIVE: 'var(--olive)', PENDING_APPROVAL: '#d9a441', SUSPENDED: 'var(--edge)', REJECTED: '#c9cfc4' }
const joined = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })

export default function AdminHomePage() {
  const users = useLoad('', loadUsers)
  const pending = useLoad('', loadPending)
  const all = users.data
  const active = all?.filter(({ status }) => status === 'ACTIVE')
  const latest = all && [...all].filter(({ createdAt }) => createdAt).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 5)

  return (
    <main className="page">
      <div className="page-head">
        <div className="page-title">
          <p className="muted dash-date">Comptes et accès de la coopérative</p>
          <h1>Administration</h1>
        </div>
        <button className="button-quiet" type="button" onClick={() => { users.retry(); pending.retry() }}>Actualiser</button>
        <Link className="button" to="/admin/inscriptions">Examiner les inscriptions</Link>
      </div>
      {users.error && <LoadError load={users} />}
      {pending.error && <LoadError load={pending} before="Les inscriptions n’ont pas pu être chargées." />}
      {!users.error && (!all || !pending.data) && <Skeleton label="Chargement" />}
      {all && pending.data && (
        <>
          <section className="figures" aria-label="Les comptes en chiffres">
            <Figure value={active.length} of={all.length} label="comptes actifs" to="/admin/comptes?statut=ACTIVE" />
            <Figure value={pending.data.length} label={pending.data.length > 1 ? 'inscriptions à examiner' : 'inscription à examiner'} to="/admin/inscriptions" />
            <Figure value={all.filter(unlinked).length} label="responsables de pressoir sans pressoir" to="/admin/comptes?role=MILL_MANAGER" />
            <Figure value={all.filter(({ status }) => status === 'SUSPENDED').length} label="comptes suspendus" to="/admin/comptes?statut=SUSPENDED" />
          </section>
          <div className="dash">
            <section className="block" aria-labelledby="roles">
              <div className="block-head"><h2 id="roles">Comptes actifs par rôle</h2><Link to="/admin/comptes">Tous les comptes</Link></div>
              <Bars rows={['FARMER', ...STAFF_ROLES].map((role) => {
                const count = active.filter((account) => account.role === role).length
                return { key: role, label: roleLabel(role), value: count, text: String(count), color: role === 'FARMER' ? 'var(--olive)' : 'var(--grove)', to: `/admin/comptes?role=${role}&statut=ACTIVE` }
              })} />
            </section>
            <div className="dash-column">
              <section className="block" aria-labelledby="statuses">
                <div className="block-head"><h2 id="statuses">Statut des comptes</h2></div>
                <div className="capacity-ring">
                  <Ring parts={Object.keys(STATUSES).map((status) => ({ value: all.filter((account) => account.status === status).length, color: STATUS_COLORS[status] }))} total={all.length}>{all.length}</Ring>
                  <ul className="status-legend">
                    {Object.entries(STATUSES).map(([status, label]) => (
                      <li key={status}><Link to={`/admin/comptes?statut=${status}`}><i style={{ background: STATUS_COLORS[status] }} />{label}<b>{all.filter((account) => account.status === status).length}</b></Link></li>
                    ))}
                  </ul>
                </div>
              </section>
              <section className="block" aria-labelledby="latest">
                <div className="block-head"><h2 id="latest">Derniers comptes créés</h2></div>
                <ul className="latest">
                  {latest.map((account) => (
                    <li key={account.id}>
                      <span className="avatar" aria-hidden="true">{account.fullName?.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span>
                      <span className="latest-main"><strong>{account.fullName}</strong><span className="muted">{roleLabel(account.role)}, {joined.format(new Date(account.createdAt))}</span></span>
                      <span className={`tour-status ${STATUS_CHIP[account.status]}`}>{STATUSES[account.status]}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </>
      )}
    </main>
  )
}
