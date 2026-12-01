import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { setMillActive } from '../../api/logistics.js'
import MillWindow from '../../components/logistics/MillWindow.jsx'
import { LoadError, MillState, Skeleton, Title } from '../../components/logistics/parts.jsx'
import { ActiveSwitch } from '../../components/logistics/Resource.jsx'
import PlaceMap from '../../components/map/PlaceMap.jsx'
import { loadMill, millError } from '../../logistics/mills.js'
import { GONE } from '../../logistics/save.js'
import { revalidate } from '../../planning/cache.js'
import { formatInstant, formatKg } from '../../planning/labels.js'
import { useLoad } from '../../planning/useLoad.js'
import '../PlanningPage.css' // shared pieces: facts, notices, loading
import '../ToursPage.css'
import '../TourPage.css'
import '../DashboardPage.css'
import '../../components/planning/TourBuilder.css'
import './Logistics.css'

const read = (id) => async () => (await loadMill(id)).mill
const coordinates = ({ latitude, longitude }) => `${latitude.toFixed(5).replace('.', ',')} · ${longitude.toFixed(5).replace('.', ',')}`

function Mill({ id, query }) {
  const loaded = useLoad(id, loadMill)
  const [newer, setNewer] = useState(null) // what was saved here, until it is read again
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState('')
  const known = loaded.data?.mill
  const mill = newer && !(Date.parse(known?.updatedAt) >= Date.parse(newer.updatedAt)) ? newer : known

  function changed(saved, text) {
    if (saved) setNewer(saved)
    setNotice(text)
    revalidate(`mill|${id}`)
    revalidate('mills') // also read by the Collection Manager's planning
  }

  const back = <Link className="button-quiet back" to={`/logistique/pressoirs${query}`}>Tous les pressoirs</Link>
  if (!mill) {
    return (
      <main className="page">
        {back}
        {loaded.error && <LoadError load={loaded} />}
        {!loaded.error && !loaded.data && <Skeleton label="Chargement du pressoir" />}
        {loaded.data && <h1 className="tour-gone">{GONE}</h1>}
      </main>
    )
  }
  return (
    <main className="page">
      {back}
      <div className="resource-head">
        <Title>{mill.name}</Title>
        <MillState active={mill.active} />
        <button className="button-quiet" type="button" onClick={() => { setNotice(''); loaded.retry() }}>Actualiser</button>
      </div>
      {editing && (
        <MillWindow
          mill={mill} read={read(id)} onClose={() => setEditing(false)} onChangedElsewhere={(current) => changed(current, '')}
          onSaved={(saved) => {
            setEditing(false)
            changed(saved, 'Les informations sont enregistrées.')
          }}
        />
      )}
      <p className="resource-notice" role="status">{notice}</p>
      <div className="dash">
        <div className="dash-column">
          <section className="block" aria-label="Fiche">
            <div className="block-head"><h2>Fiche</h2></div>
            <dl className="facts">
              <div><dt>Capacité de traitement</dt><dd>{formatKg(mill.dailyCapacityKg)} par jour</dd></div>
              <div><dt>Adresse</dt><dd>{mill.address || 'Non renseignée'}</dd></div>
              <div><dt>Coordonnées</dt><dd>{mill.latitude != null && mill.longitude != null ? coordinates(mill) : 'Non renseignées'}</dd></div>
              <div><dt>Ajouté le</dt><dd>{formatInstant(mill.createdAt)}</dd></div>
              <div><dt>Modifié le</dt><dd>{formatInstant(mill.updatedAt)}</dd></div>
            </dl>
            <p className="muted mill-note">La capacité est comparée chaque jour aux quantités des tournées confirmées vers ce pressoir.</p>
            <div className="resource-actions">
              <button className="button-quiet" type="button" onClick={() => { setNotice(''); setEditing(true) }}>Modifier</button>
              <ActiveSwitch
                kind="mills" item={mill} read={read(id)} name={mill.name} onDone={changed} explain={millError}
                send={(active) => setMillActive(mill.id, active)}
                warning={`« ${mill.name} » ne pourra plus être choisi pour une tournée. Les tournées déjà confirmées gardent ce pressoir ; les brouillons qui l’utilisent ne pourront plus être confirmés. Vous pourrez le réactiver.`}
              />
            </div>
          </section>
        </div>
        <section className="block" aria-label="Emplacement">
          <div className="block-head"><h2>Emplacement</h2></div>
          <PlaceMap mills={[mill]} label={`Emplacement de ${mill.name}`} />
        </section>
      </div>
    </main>
  )
}

export default function LogisticsMillPage() {
  const { id } = useParams()
  const { search } = useLocation()
  return <Mill key={id} id={id} query={search} />
}
