import { useState } from 'react'
import { approveFarmer } from '../../api/admin.js'
import { adminError, loadPending } from '../../admin/admin.js'
import { RefuseWindow } from '../../components/admin/AccountWindows.jsx'
import { LoadError, Skeleton } from '../../components/logistics/parts.jsx'
import SortableTable from '../../components/SortableTable.jsx'
import { useRun } from '../../logistics/useRun.js'
import { revalidate } from '../../planning/cache.js'
import { formatInstant } from '../../planning/labels.js'
import { useLoad } from '../../planning/useLoad.js'
import '../PlanningPage.css' // shared pieces: notices, loading
import '../ToursPage.css'
import './Admin.css'

const COLUMNS = [[null, 'Nom'], [null, 'E-mail'], [null, 'Téléphone'], [null, 'CIN'], [null, 'Inscrit le'], [null, '']]

// Farmers who verified their email and wait for an administrator (stories #2, #3)
export default function SignupsPage() {
  const pending = useLoad('', loadPending)
  const [refusing, setRefusing] = useState(null)
  const [notice, setNotice] = useState('')
  const run = useRun(adminError)
  const done = (text) => {
    setRefusing(null)
    setNotice(text)
    revalidate('admin-pending')
    revalidate('admin-users')
  }
  const approve = (farmer) => run.run(async () => {
    await approveFarmer(farmer.id)
    done(`${farmer.fullName} peut maintenant se connecter.`)
  })
  const list = pending.data && [...pending.data].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))

  return (
    <main className="page">
      <div className="page-head">
        <h1>Inscriptions</h1>
        <button className="button-quiet" type="button" onClick={pending.retry}>Actualiser</button>
      </div>
      <p className="muted admin-lead">Agriculteurs ayant vérifié leur adresse e-mail, en attente de validation. Les plus anciens en premier.</p>
      <div role="status">{notice && <p className="page-notice">{notice}</p>}</div>
      {refusing && <RefuseWindow farmer={refusing} onClose={() => setRefusing(null)} onSaved={() => done(`L’inscription de ${refusing.fullName} est refusée.`)} />}
      {run.error && <p className="urgent" role="alert">{run.error}</p>}
      {pending.error && <LoadError load={pending} />}
      {!pending.error && !list && <Skeleton label="Chargement des inscriptions" />}
      {list?.length === 0 && <div className="empty"><p>Aucune inscription en attente.</p></div>}
      {list?.length > 0 && (
        <SortableTable columns={COLUMNS} numeric={[]} filters={{}} onSort={() => {}}>
          {list.map((farmer) => (
            <tr key={farmer.id}>
              <td>{farmer.fullName}</td>
              <td>{farmer.email}</td>
              <td>{farmer.phone}</td>
              <td>{farmer.cin}</td>
              <td>{farmer.createdAt ? formatInstant(farmer.createdAt) : ''}</td>
              <td className="row-actions">
                <button className="button small" type="button" aria-disabled={run.busy} onClick={() => approve(farmer)}>Approuver</button>
                <button className="button-quiet danger" type="button" onClick={() => { setNotice(''); setRefusing(farmer) }}>Refuser</button>
              </td>
            </tr>
          ))}
        </SortableTable>
      )}
    </main>
  )
}
