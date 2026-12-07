import { Link } from 'react-router'
import { useAuth } from '../../auth/AuthContext.jsx'
import { Notice, OrchardRow, ProblemRow, QuickActions, Windows } from '../../components/farmer/FarmerParts.jsx'
import Figure from '../../components/Figure.jsx'
import { useWindows } from '../../farmer/useWindows.js'
import { LoadError, Skeleton } from '../../components/logistics/parts.jsx'
import { byName, firstName, isActive, loadOrchards, loadProblems, loadRequests, MY_REQUEST_STATUSES, REQUEST_STEPS } from '../../farmer/lists.js'
import { formatDate, formatKg, isOpenProblem } from '../../planning/labels.js'
import { useLoad } from '../../planning/useLoad.js'
import '../DashboardPage.css'
import './Farmer.css'

const hectares = (orchards) => Math.round(orchards.reduce((sum, { surfaceAreaHectares }) => sum + (Number(surfaceAreaHectares) || 0), 0) * 10) / 10

// One sentence on where things stand
function summary(orchards, active, open) {
  if (!orchards || !active) return 'Suivez vos vergers et vos demandes de récolte.'
  if (orchards.length === 0) return 'Commencez par enregistrer votre verger.'
  const pending = active.filter(({ status }) => status === 'PENDING').length
  const parts = [
    active.length === 0 ? 'Aucune demande de récolte en cours' : `${active.length} ${active.length > 1 ? 'demandes de récolte en cours' : 'demande de récolte en cours'}${pending > 0 ? `, dont ${pending} en attente de la coopérative` : ''}`,
    open?.length > 0 && `${open.length} ${open.length > 1 ? 'problèmes signalés sont examinés' : 'problème signalé est examiné'}`,
  ]
  return `${parts.filter(Boolean).join('. ')}.`
}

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
      <section className="farm-hero">
        <div className="farm-hero-words">
          <h1>Bonjour {firstName(user.fullName)}</h1>
          <p>{summary(orchards.data, active, open)}</p>
        </div>
        <button className="button-quiet phone-only" type="button" onClick={logout}>Se déconnecter</button>
        {!none && <QuickActions disabled={!orchards.data} onOpen={(kind) => windows.show(kind)} />}
      </section>
      <Notice notice={windows.notice} onClose={() => windows.setNotice(null)} />
      <Windows windows={windows} orchards={orchards.data} requests={requests.data} />

      {none && (
        <section className="block first-orchard">
          <h2>Ajoutez votre premier verger</h2>
          <p className="muted">Une fois votre verger enregistré, vous pourrez demander une récolte et signaler sa maturité ou un problème.</p>
          <button className="button" type="button" onClick={() => windows.show('orchard')}>Ajouter un verger</button>
        </section>
      )}

      {!none && orchards.data && requests.data && (
        <section className="figures" aria-label="Mon exploitation en chiffres">
          <Figure value={orchards.data.length} label={`${orchards.data.length > 1 ? 'vergers' : 'verger'}, ${String(hectares(orchards.data)).replace('.', ',')} ha`} to="/agriculteur/vergers" />
          <Figure value={active.length} label={active.length > 1 ? 'demandes en cours' : 'demande en cours'} to="/agriculteur/demandes" />
          <Figure value={requests.data.filter(({ status }) => status === 'COMPLETED').length} label="récoltes terminées" to="/agriculteur/demandes" />
          <Figure value={open?.length ?? 0} label="problèmes en cours d’examen" to="/agriculteur/signalements?onglet=problemes" />
        </section>
      )}

      <div className="farmer-columns">
        <div className="farm-col">
          <section className="block" aria-labelledby="home-requests">
            <div className="block-head"><h2 id="home-requests">Où en sont mes demandes</h2><Link to="/agriculteur/demandes">Toutes</Link></div>
            {requests.error && <LoadError load={requests} />}
            {!requests.error && !active && <Skeleton label="Chargement des demandes" />}
            {active?.length === 0 && <p className="muted block-empty">Aucune demande en cours.</p>}
            {active?.length > 0 && (
              <ul className="request-road">
                {active.map((request) => {
                  const reached = REQUEST_STEPS.indexOf(request.status)
                  return (
                    <li key={request.id}>
                      <Link to={`/agriculteur/demandes/${encodeURIComponent(request.id)}`}>
                        <span className="road-head">
                          <strong>{request.orchardName ?? 'Verger'}</strong>
                          <span className="muted">{formatKg(request.estimatedQuantityKg)}{request.preferredDate ? `, souhaitée le ${formatDate(request.preferredDate)}` : ''}</span>
                        </span>
                        <span className="road" aria-hidden="true">{REQUEST_STEPS.map((step, index) => <i key={step} className={index <= reached ? 'on' : undefined} />)}</span>
                        <span className="road-steps" aria-hidden="true">{REQUEST_STEPS.map((step, index) => <span key={step} className={index === reached ? 'now' : undefined}>{index === 0 ? 'Envoyée' : MY_REQUEST_STATUSES[step]}</span>)}</span>
                        <span className="visually-hidden">Étape : {MY_REQUEST_STATUSES[request.status]}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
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
