import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { changeStatus } from '../../api/admin.js'
import { adminError, ALL_ROLES, loadUsers, STATUS_CHIP, STATUSES, unlinked } from '../../admin/admin.js'
import { useAuth } from '../../auth/AuthContext.jsx'
import { roleLabel } from '../../auth/roles.js'
import { RoleWindow, StaffWindow } from '../../components/admin/AccountWindows.jsx'
import FilterCounts from '../../components/FilterCounts.jsx'
import { Ask, LoadError, Skeleton } from '../../components/logistics/parts.jsx'
import SortableTable from '../../components/SortableTable.jsx'
import { useRun } from '../../logistics/useRun.js'
import { revalidate } from '../../planning/cache.js'
import { loadMills } from '../../planning/loaders.js'
import { normalize } from '../../planning/orchards.js'
import { countByStatus } from '../../planning/tours.js'
import { useLoad } from '../../planning/useLoad.js'
import '../PlanningPage.css' // shared pieces: notices, loading
import '../ToursPage.css'
import '../../components/planning/TourBuilder.css' // the confirmation block
import './Admin.css'

const COLUMNS = [[null, 'Nom'], [null, 'E-mail'], [null, 'Rôle'], [null, 'Pressoir'], [null, 'Statut'], [null, '']]

export default function AccountsPage() {
  const { user: me } = useAuth()
  const [params, setParams] = useSearchParams()
  const users = useLoad('', loadUsers)
  const mills = useLoad('mills', loadMills)
  const [dialog, setDialog] = useState(null) // { kind: 'staff' } or { kind: 'role', account }
  const [asking, setAsking] = useState(null) // account to suspend
  const [notice, setNotice] = useState('')
  const run = useRun(adminError)
  const role = ALL_ROLES.includes(params.get('role')) ? params.get('role') : ''
  const status = STATUSES[params.get('statut')] ? params.get('statut') : ''
  const q = params.get('q') ?? ''
  const change = (changes) => {
    const next = new URLSearchParams(params)
    for (const [name, value] of Object.entries(changes)) if (value) next.set(name, value); else next.delete(name)
    setParams(next, { replace: true })
  }
  const millName = (id) => {
    const mill = mills.data?.find((item) => item.id === id)
    return mill ? `${mill.name}${mill.active ? '' : ' (désactivé)'}` : '…'
  }
  const saved = (text) => {
    setDialog(null)
    setAsking(null)
    setNotice(text)
    revalidate('admin-users')
  }
  const setStatus = (account, next) => run.run(async () => {
    await changeStatus(account.id, next)
    saved(next === 'SUSPENDED' ? `Le compte de ${account.fullName} est suspendu : ses accès sont coupés.` : `Le compte de ${account.fullName} est réactivé.`)
  })

  const byRole = users.data?.filter((account) => !role || account.role === role)
  const needle = normalize(q.trim())
  const shown = byRole?.filter((account) => (!status || account.status === status)
    && (!needle || [account.fullName, account.email, account.phone].some((text) => text && normalize(text).includes(needle))))
    .sort((a, b) => (a.fullName ?? '').localeCompare(b.fullName ?? '', 'fr'))

  return (
    <main className="page">
      <div className="page-head">
        <h1>Comptes</h1>
        <button className="button-quiet" type="button" onClick={() => { users.retry(); mills.retry() }}>Actualiser</button>
        <button className="button" type="button" onClick={() => { setNotice(''); setDialog({ kind: 'staff' }) }}>Nouveau compte</button>
      </div>
      <div role="status">{notice && <p className="page-notice">{notice}</p>}</div>
      {dialog?.kind === 'staff' && (
        <StaffWindow mills={mills.data ?? []} onClose={() => setDialog(null)} onSaved={(account) => saved(`Le compte de ${account.fullName} est créé. Transmettez-lui son mot de passe provisoire.`)} />
      )}
      {dialog?.kind === 'role' && (
        <RoleWindow account={dialog.account} mills={mills.data ?? []} onClose={() => setDialog(null)} onSaved={(account) => saved(`${account.fullName} est maintenant ${roleLabel(account.role)}.`)} />
      )}
      {asking && (
        <Ask label="Suspendre le compte" danger busy={run.busy} onConfirm={() => setStatus(asking, 'SUSPENDED')} onCancel={() => setAsking(null)}>
          <p>Suspendre le compte de {asking.fullName} ? Ses accès sont coupés immédiatement ; vous pourrez le réactiver.</p>
        </Ask>
      )}
      {run.error && <p className="urgent" role="alert">{run.error}</p>}
      <FilterCounts
        allLabel="Tous" labels={STATUSES} total={byRole?.length} value={status}
        counts={byRole && countByStatus(byRole)} onChange={(next) => change({ statut: next === status ? '' : next })}
      />
      <div className="tour-tools">
        <input type="search" aria-label="Rechercher un compte" placeholder="Nom, e-mail, téléphone" value={q} onChange={(event) => change({ q: event.target.value })} />
        <label>
          <span className="visually-hidden">Rôle</span>
          <select value={role} onChange={(event) => change({ role: event.target.value })}>
            <option value="">Tous les rôles</option>
            {ALL_ROLES.map((item) => <option key={item} value={item}>{roleLabel(item)}</option>)}
          </select>
        </label>
        {shown && <p className="muted" role="status">{shown.length} {shown.length > 1 ? 'comptes' : 'compte'}</p>}
      </div>
      {users.error && <LoadError load={users} />}
      {!users.error && !shown && <Skeleton label="Chargement des comptes" />}
      {shown?.length === 0 && <div className="empty"><p>Aucun compte ne correspond à ces filtres.</p></div>}
      {shown?.length > 0 && (
        <SortableTable columns={COLUMNS} numeric={[]} filters={{}} onSort={() => {}}>
          {shown.map((account) => {
            const self = account.email === me.email
            return (
              <tr key={account.id}>
                <td>{account.fullName}{self && <span className="muted cell-note">Vous</span>}</td>
                <td>{account.email}</td>
                <td>{roleLabel(account.role)}</td>
                <td>{account.role !== 'MILL_MANAGER' ? '' : unlinked(account) ? <span className="urgent">Pressoir non relié</span> : millName(account.oilMillId)}</td>
                <td><span className={`tour-status ${STATUS_CHIP[account.status]}`}>{STATUSES[account.status] ?? account.status}</span></td>
                <td className="row-actions">
                  <button className="button-quiet" type="button" onClick={() => { setNotice(''); setDialog({ kind: 'role', account }) }}>{unlinked(account) ? 'Relier un pressoir' : 'Changer le rôle'}</button>
                  {account.status === 'ACTIVE' && !self && <button className="button-quiet danger" type="button" onClick={() => { setNotice(''); setAsking(account) }}>Suspendre</button>}
                  {account.status === 'SUSPENDED' && <button className="button-quiet" type="button" aria-disabled={run.busy} onClick={() => setStatus(account, 'ACTIVE')}>Réactiver</button>}
                </td>
              </tr>
            )
          })}
        </SortableTable>
      )}
    </main>
  )
}
