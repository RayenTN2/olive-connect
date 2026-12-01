import { useNavigate } from 'react-router'
import PlaceMap from '../../components/map/PlaceMap.jsx'
import { Notice, OrchardRow, Windows } from '../../components/farmer/FarmerParts.jsx'
import { useWindows } from '../../farmer/useWindows.js'
import { LoadError, Skeleton } from '../../components/logistics/parts.jsx'
import { byName, loadOrchards } from '../../farmer/lists.js'
import { useLoad } from '../../planning/useLoad.js'
import './Farmer.css'

export default function OrchardsPage() {
  const navigate = useNavigate()
  const orchards = useLoad('', loadOrchards)
  const windows = useWindows()
  const list = orchards.data && [...orchards.data].sort(byName)

  return (
    <main className="page farmer-page">
      <div className="page-head">
        <h1>Mes vergers</h1>
        <button className="button" type="button" onClick={() => windows.show('orchard')}>Nouveau verger</button>
      </div>
      <Notice notice={windows.notice} onClose={() => windows.setNotice(null)} />
      <Windows windows={windows} orchards={orchards.data} />
      {orchards.error && <LoadError load={orchards} />}
      {!orchards.error && !list && <Skeleton label="Chargement des vergers" />}
      {list?.length === 0 && (
        <div className="empty">
          <p>Aucun verger enregistré. Ajoutez-en un pour pouvoir demander une récolte.</p>
          <button className="button-quiet" type="button" onClick={() => windows.show('orchard')}>Ajouter un verger</button>
        </div>
      )}
      {list?.length > 0 && (
        <div className="orchards-layout">
          <ul className="farm-rows" aria-label={`${list.length} ${list.length > 1 ? 'vergers' : 'verger'}`}>
            {list.map((orchard) => <OrchardRow key={orchard.id} orchard={orchard} />)}
          </ul>
          <PlaceMap orchards={list} onOpen={(id) => navigate(`/agriculteur/vergers/${encodeURIComponent(id)}`)} />
        </div>
      )}
    </main>
  )
}
