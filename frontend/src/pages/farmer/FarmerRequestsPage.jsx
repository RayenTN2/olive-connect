import { useSearchParams } from 'react-router'
import FilterCounts from '../../components/FilterCounts.jsx'
import { Notice, RequestRow, Windows } from '../../components/farmer/FarmerParts.jsx'
import { useWindows } from '../../farmer/useWindows.js'
import { LoadError, Skeleton } from '../../components/logistics/parts.jsx'
import { isActive, loadOrchards, loadRequests, newestFirst } from '../../farmer/lists.js'
import { countByStatus } from '../../planning/tours.js'
import { useLoad } from '../../planning/useLoad.js'
import '../ToursPage.css' // count cards
import './Farmer.css'

const GROUPS = { EN_COURS: 'En cours', TERMINEES: 'Terminées' }
const groupOf = (request) => (isActive(request) ? 'EN_COURS' : 'TERMINEES')

export default function FarmerRequestsPage() {
  const [params, setParams] = useSearchParams()
  const orchards = useLoad('', loadOrchards)
  const requests = useLoad('', loadRequests)
  const windows = useWindows()
  const group = GROUPS[params.get('groupe')] ? params.get('groupe') : ''
  const all = requests.data && [...requests.data].sort(newestFirst('submittedAt'))
  const shown = all?.filter((request) => !group || groupOf(request) === group)
  const noOrchard = orchards.data?.length === 0

  return (
    <main className="page farmer-page">
      <div className="page-head">
        <h1>Mes demandes</h1>
        <button className="button" type="button" aria-disabled={!orchards.data || noOrchard} onClick={() => orchards.data && !noOrchard && windows.show('request')}>Nouvelle demande</button>
      </div>
      {noOrchard && <p className="muted">Ajoutez d’abord un verger pour pouvoir demander une récolte.</p>}
      <Notice notice={windows.notice} onClose={() => windows.setNotice(null)} />
      <Windows windows={windows} orchards={orchards.data} requests={requests.data} />
      <FilterCounts
        allLabel="Toutes" labels={GROUPS} total={all?.length} value={group}
        counts={all && countByStatus(all.map((request) => ({ status: groupOf(request) })))}
        onChange={(next) => setParams(next && next !== group ? { groupe: next } : {}, { replace: true })}
      />
      {requests.error && <LoadError load={requests} />}
      {!requests.error && !shown && <Skeleton label="Chargement des demandes" />}
      {shown?.length === 0 && <div className="empty"><p>{all.length === 0 ? 'Vous n’avez encore envoyé aucune demande de récolte.' : 'Aucune demande dans ce groupe.'}</p></div>}
      {shown?.length > 0 && <ul className="farm-rows">{shown.map((request) => <RequestRow key={request.id} request={request} />)}</ul>}
    </main>
  )
}
