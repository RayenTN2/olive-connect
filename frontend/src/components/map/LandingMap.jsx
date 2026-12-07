import { useEffect, useState } from 'react'
import PlaceMap from './PlaceMap.jsx'

// The visitor's map: GET /api/orchards/map/public needs no account, so it is fetched directly
// (the clients in src/api/ all send the signed-in user's token)
export default function LandingMap() {
  const [orchards, setOrchards] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let left = false
    fetch('/api/orchards/map/public', { headers: { Accept: 'application/json' } })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((collection) => {
        if (left) return
        setOrchards((collection.features ?? []).map(({ id, geometry, properties }) => ({
          id: properties?.orchardId ?? id,
          name: properties?.name ?? 'Verger',
          longitude: geometry?.coordinates?.[0],
          latitude: geometry?.coordinates?.[1],
          currentMaturity: properties?.currentMaturity,
        })))
      })
      .catch(() => !left && setFailed(true))
    return () => { left = true }
  }, [])

  const note = failed
    ? 'La carte des vergers ne répond pas pour le moment.'
    : orchards?.length === 0 ? 'Aucun verger n’est encore enregistré.' : null

  return (
    <div className="landing-map-wrap">
      <PlaceMap orchards={orchards ?? []} label="Carte publique des vergers" className="landing-map" />
      {note && <p className="landing-map-note" role="status">{note}</p>}
    </div>
  )
}
