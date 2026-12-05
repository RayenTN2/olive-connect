import { useSearchParams } from 'react-router'
import { MaturityRow, Notice, ProblemRow, Windows } from '../../components/farmer/FarmerParts.jsx'
import { useWindows } from '../../farmer/useWindows.js'
import { LoadError, Skeleton } from '../../components/logistics/parts.jsx'
import { loadMaturity, loadOrchards, loadProblems, newestFirst } from '../../farmer/lists.js'
import { useLoad } from '../../planning/useLoad.js'
import '../ToursPage.css' // tabs
import './Farmer.css'

const TABS = { maturite: 'Maturité', problemes: 'Problèmes' }

export default function FarmerReportsPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('onglet') === 'problemes' ? 'problemes' : 'maturite'
  const orchards = useLoad('', loadOrchards)
  const maturity = useLoad(tab === 'maturite' ? '' : null, loadMaturity)
  const problems = useLoad(tab === 'problemes' ? '' : null, loadProblems)
  const windows = useWindows()
  const load = tab === 'maturite' ? maturity : problems
  const items = load.data && [...load.data].sort(newestFirst('reportedAt'))
  const noOrchard = orchards.data?.length === 0
  const kind = tab === 'maturite' ? 'maturity' : 'problem'

  return (
    <main className="page farmer-page">
      <div className="page-head">
        <h1>Mes signalements</h1>
        <button className="button" type="button" aria-disabled={!orchards.data || noOrchard} onClick={() => orchards.data && !noOrchard && windows.show(kind)}>
          {tab === 'maturite' ? 'Signaler la maturité' : 'Signaler un problème'}
        </button>
      </div>
      {noOrchard && <p className="muted">Ajoutez d’abord un verger pour pouvoir faire un signalement.</p>}
      <Notice notice={windows.notice} onClose={() => windows.setNotice(null)} />
      <Windows windows={windows} orchards={orchards.data} />
      <nav className="page-tabs" aria-label="Type de signalement">
        {Object.entries(TABS).map(([key, label]) => (
          <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => setParams(key === 'maturite' ? {} : { onglet: key }, { replace: true })}>{label}</button>
        ))}
      </nav>
      {load.error && <LoadError load={load} />}
      {!load.error && !items && <Skeleton label="Chargement des signalements" />}
      {items?.length === 0 && <div className="empty"><p>{tab === 'maturite' ? 'Aucun signalement de maturité envoyé.' : 'Aucun problème signalé.'}</p></div>}
      {items?.length > 0 && (
        <ul className="farm-rows tab-rows">
          {items.map((report) => (tab === 'maturite' ? <MaturityRow key={report.id} report={report} /> : <ProblemRow key={report.id} report={report} />))}
        </ul>
      )}
    </main>
  )
}
