import { Link } from 'react-router'
import { loadPending, loadUsers, STAFF_ROLES, unlinked } from '../../admin/admin.js'
import { roleLabel } from '../../auth/roles.js'
import { LoadError, Skeleton } from '../../components/logistics/parts.jsx'
import { useLoad } from '../../planning/useLoad.js'
import '../PlanningPage.css' // shared pieces: notices, loading, facts
import '../ToursPage.css'
import '../DashboardPage.css'
import './Admin.css'

// What needs the administrator: sign-ups waiting, mill managers without a mill, suspended accounts
function Todo({ count, text, to }) {
  return (
    <Link className={count > 0 ? 'admin-todo active' : 'admin-todo'} to={to}>
      <span className="count-number">{count}</span>
      {text}
    </Link>
  )
}

export default function AdminHomePage() {
  const users = useLoad('', loadUsers)
  const pending = useLoad('', loadPending)
  const all = users.data
  const active = all?.filter(({ status }) => status === 'ACTIVE')

  return (
    <main className="page">
      <div className="page-head">
        <h1>Administration</h1>
        <button className="button-quiet" type="button" onClick={() => { users.retry(); pending.retry() }}>Actualiser</button>
      </div>
      {users.error && <LoadError load={users} />}
      {pending.error && <LoadError load={pending} before="Les inscriptions n’ont pas pu être chargées." />}
      {!users.error && (!all || !pending.data) && <Skeleton label="Chargement" />}
      {all && pending.data && (
        <>
          <div className="admin-todos">
            <Todo count={pending.data.length} text="inscriptions à examiner" to="/admin/inscriptions" />
            <Todo count={all.filter(unlinked).length} text="responsables de pressoir sans pressoir" to="/admin/comptes?role=MILL_MANAGER" />
            <Todo count={all.filter(({ status }) => status === 'SUSPENDED').length} text="comptes suspendus" to="/admin/comptes?statut=SUSPENDED" />
          </div>
          <section className="block admin-roles" aria-labelledby="roles">
            <div className="block-head"><h2 id="roles">Comptes actifs par rôle</h2><Link to="/admin/comptes">Tous les comptes</Link></div>
            <dl className="facts">
              {['FARMER', ...STAFF_ROLES].map((role) => (
                <div key={role}><dt>{roleLabel(role)}</dt><dd><Link to={`/admin/comptes?role=${role}&statut=ACTIVE`}>{active.filter((account) => account.role === role).length}</Link></dd></div>
              ))}
            </dl>
          </section>
        </>
      )}
    </main>
  )
}
