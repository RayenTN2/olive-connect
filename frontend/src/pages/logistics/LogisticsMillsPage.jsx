import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import FilterCounts from '../../components/FilterCounts.jsx'
import MillWindow from '../../components/logistics/MillWindow.jsx'
import { LoadError, MillState, Skeleton } from '../../components/logistics/parts.jsx'
import PlaceMap from '../../components/map/PlaceMap.jsx'
import PageLoading from '../../components/PageLoading.jsx'
import SortableTable from '../../components/SortableTable.jsx'
import { revalidate } from '../../planning/cache.js'
import { formatKg } from '../../planning/labels.js'
import { loadMills } from '../../planning/loaders.js'
import { DESCENDING_FIRST, millStatus, readMillFilters, searchMills, sortMills } from '../../planning/mills.js'
import { countByStatus } from '../../planning/tours.js'
import { nextSort, useAddress } from '../../planning/useAddress.js'
import { useLoad, useReady } from '../../planning/useLoad.js'
import '../PlanningPage.css' // shared pieces: notices, loading
import '../ToursPage.css'
import './Logistics.css'

const COLUMNS = [['nom', 'Pressoir'], [null, 'Adresse'], ['capacite', 'Capacité par jour'], ['statut', 'Situation']]

export default function LogisticsMillsPage() {
  const mills = useLoad('mills', loadMills)
  const ready = useReady(mills)
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(null)
  const { params, text, type, change, clear } = useAddress()
  const filters = readMillFilters(params, '') // the remaining-capacity day is a planning tool, not shown here
  const query = params.toString()
  const open = (id) => `/logistique/pressoirs/${encodeURIComponent(id)}${query ? `?${query}` : ''}`

  if (!ready) return <main className="page"><PageLoading /></main>
  const found = mills.data && searchMills(mills.data, filters)
  const shown = found && sortMills(found.filter((mill) => !filters.statut || millStatus(mill) === filters.statut), filters, null)
  return (
    <main className="page">
      <div className="page-head">
        <h1>Pressoirs</h1>
        <button className="button-quiet" type="button" onClick={mills.retry}>Actualiser</button>
        <button className="button" type="button" onClick={() => { setAdded(null); setAdding(true) }}>Nouveau pressoir</button>
      </div>
      <div role="status">{added && <p className="page-notice">« {added.name} » est ajouté. <Link to={open(added.id)}>Voir la fiche</Link></p>}</div>
      {adding && (
        <MillWindow
          mill={null} onClose={() => setAdding(false)}
          onSaved={(saved) => {
            setAdding(false)
            setAdded(saved)
            revalidate('mills') // also read by the Collection Manager's planning
          }}
        />
      )}
      <FilterCounts
        allLabel="Tous" labels={{ active: 'Actifs', inactive: 'Désactivés' }} total={found?.length}
        counts={found && countByStatus(found.map((mill) => ({ status: millStatus(mill) })))} value={filters.statut}
        onChange={(statut) => change({ statut: filters.statut === statut ? '' : statut })}
      />
      <div className="tour-tools">
        <input type="search" aria-label="Rechercher un pressoir" placeholder="Nom, adresse" value={text} onChange={(event) => type(event.target.value)} />
        {shown && <p className="muted" role="status">{shown.length} {shown.length > 1 ? 'pressoirs' : 'pressoir'}</p>}
      </div>
      {mills.error && <LoadError load={mills} />}
      {!mills.error && !shown && <Skeleton label="Chargement des pressoirs" />}
      {shown?.length === 0 && (
        <div className="empty">
          <p>{mills.data.length === 0 ? 'Aucun pressoir enregistré.' : 'Aucun pressoir ne correspond à ces filtres.'}</p>
          {mills.data.length > 0
            ? <button className="button-quiet" type="button" onClick={() => clear()}>Effacer les filtres</button>
            : <button className="button-quiet" type="button" onClick={() => setAdding(true)}>Ajouter un pressoir</button>}
        </div>
      )}
      {shown?.length > 0 && (
        <div className="mills-layout">
          <SortableTable columns={COLUMNS} numeric={['capacite']} filters={filters} onSort={(key) => change(nextSort(filters, key, DESCENDING_FIRST))}>
            {shown.map((mill) => (
              <tr key={mill.id}>
                <td><Link to={open(mill.id)}>{mill.name}</Link></td>
                <td>{mill.address || 'Non renseignée'}</td>
                <td className="numeric">{formatKg(mill.dailyCapacityKg)}</td>
                <td><MillState active={mill.active} /></td>
              </tr>
            ))}
          </SortableTable>
          <PlaceMap mills={shown} onOpen={(id) => navigate(open(id))} label="Carte des pressoirs" />
        </div>
      )}
    </main>
  )
}
