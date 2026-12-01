import { Link } from 'react-router'
import { useAuth } from '../../auth/AuthContext.jsx'
import { Notice, OrchardRow, ProblemRow, QuickActions, RequestRow, Windows } from '../../components/farmer/FarmerParts.jsx'
import { useWindows } from '../../farmer/useWindows.js'
import { LoadError, Skeleton } from '../../components/logistics/parts.jsx'
import { byName, firstName, isActive, loadOrchards, loadProblems, loadRequests } from '../../farmer/lists.js'
import { isOpenProblem } from '../../planning/labels.js'
import { useLoad } from '../../planning/useLoad.js'
import './Farmer.css'

export default function FarmerHomePage() {
  const { user, logout } = useAuth()
  const orchards = useLoad('', loadOrchards)
  const requests = useLoad('', loadRequests)
  const problems = useLoad('', loadProblems)
  const windows = useWindows()
  const none = orchards.data?.length === 0
  const active = requests.data?.filter(isActive)
  const open = problems.data?.filter(isOpenProblem)

  return (
    <main className="page farmer-page">
      <div className="farmer-hello">
        <div>
          <h1>Bonjour {firstName(user.fullName)}</h1>
          <p className="muted">Suivez vos vergers et vos demandes de récolte.</p>
        </div>
        <button className="button-quiet phone-only" type="button" onClick={logout}>Se déconnecter</button>
      </div>
      <Notice notice={windows.notice} onClose={() => windows.setNotice(null)} />
      <Windows windows={windows} orchards={orchards.data} requests={requests.data} />

      {none ? (
        <section className="block first-orchard">
          <h2>Ajoutez votre premier verger</h2>
          <p className="muted">Une fois votre verger enregistré, vous pourrez demander une récolte et signaler sa maturité ou un problème.</p>
          <button className="button" type="button" onClick={() => windows.show('orchard')}>Ajouter un verger</button>
        </section>
      ) : (
        <QuickActions disabled={!orchards.data} onOpen={(kind) => windows.show(kind)} />
      )}

      <div className="farmer-columns">
        <div className="farm-col">
          <section className="block" aria-labelledby="home-requests">
            <div className="block-head"><h2 id="home-requests">Demandes en cours</h2><Link to="/agriculteur/demandes">Toutes</Link></div>
            {requests.error && <LoadError load={requests} />}
            {!requests.error && !active && <Skeleton label="Chargement des demandes" />}
            {active?.length === 0 && <p className="muted block-empty">Aucune demande en cours.</p>}
            {active?.length > 0 && <ul className="farm-rows">{active.map((request) => <RequestRow key={request.id} request={request} />)}</ul>}
          </section>

          <section className="block" aria-labelledby="home-problems">
            <div className="block-head"><h2 id="home-problems">Problèmes en cours d’examen</h2><Link to="/agriculteur/signalements?onglet=problemes">Tous</Link></div>
            {problems.error && <LoadError load={problems} />}
            {!problems.error && !open && <Skeleton label="Chargement des signalements" />}
            {open?.length === 0 && <p className="muted block-empty">Aucun problème en attente.</p>}
            {open?.length > 0 && <ul className="farm-rows">{open.map((report) => <ProblemRow key={report.id} report={report} />)}</ul>}
          </section>
        </div>
        <div className="farm-col">
          <section className="block" aria-labelledby="home-orchards">
            <div className="block-head"><h2 id="home-orchards">Mes vergers</h2><Link to="/agriculteur/vergers">Tous</Link></div>
            {orchards.error && <LoadError load={orchards} />}
            {!orchards.error && !orchards.data && <Skeleton label="Chargement des vergers" />}
            {none && <p className="muted block-empty">Aucun verger enregistré.</p>}
            {orchards.data?.length > 0 && <ul className="farm-rows">{[...orchards.data].sort(byName).slice(0, 4).map((orchard) => <OrchardRow key={orchard.id} orchard={orchard} />)}</ul>}
          </section>
        </div>
      </div>
    </main>
  )
}
