import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import { maturityOf } from '../../planning/labels.js'
import { markSvg } from '../../planning/mark.js'
import './PlaceMap.css'

const SFAX = [34.74, 10.76]
const ORCHARD_ZOOM = 15

const icons = new Map()
function iconFor(color, picked = false) {
  const key = `${color} ${picked}`
  if (!icons.has(key)) {
    const html = picked
      ? '<svg viewBox="0 0 24 32" width="30" height="40"><path d="M12 31s10-11.2 10-19A10 10 0 0 0 2 12c0 7.8 10 19 10 19Z" fill="#3f6b4f" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="#fff"/></svg>'
      : markSvg({ state: 'place', color, size: 28 })
    icons.set(key, L.divIcon({ className: 'orchard-marker', html, iconSize: picked ? [30, 40] : [32, 32], iconAnchor: picked ? [15, 39] : [16, 16] }))
  }
  return icons.get(key)
}

const position = (place) => [place.latitude, place.longitude]

// Same drawing as the planning map's mills; a switched-off mill is grey
const millSvg = (active) => `<svg viewBox="0 0 24 24" width="28" height="28"><rect x="1" y="1" width="22" height="22" rx="7.5" fill="#fff" stroke="${active ? '#2f6fb5' : '#8d8f89'}" stroke-width="2"/><path d="M6.5 17v-6l3.2 2.2V11l3.2 2.2V8h4.6v9Z" fill="none" stroke="${active ? '#2f6fb5' : '#8d8f89'}" stroke-width="1.6" stroke-linejoin="round"/></svg>`
const MILL_ICONS = { true: L.divIcon({ className: 'mill-marker', html: millSvg(true), iconSize: [28, 28] }), false: L.divIcon({ className: 'mill-marker', html: millSvg(false), iconSize: [28, 28] }) }

// The map is measured once by Leaflet; a window or a phone rotating changes its size
function FollowSize() {
  const map = useMap()
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])
  return null
}

// Shows every orchard once, when the map opens
function FitOnce({ points }) {
  const map = useMap()
  const done = useRef(false)
  useEffect(() => {
    if (done.current || points.length === 0) return
    done.current = true
    if (points.length === 1) map.setView(points[0], ORCHARD_ZOOM, { animate: false })
    else map.fitBounds(points, { padding: [36, 36], maxZoom: ORCHARD_ZOOM, animate: false })
  }, [map, points])
  return null
}

// focus: a place to move to (the farmer's position), each new array moves the map once
function Follow({ focus }) {
  const map = useMap()
  useEffect(() => {
    if (focus) map.setView(focus, Math.max(map.getZoom(), ORCHARD_ZOOM))
  }, [map, focus])
  return null
}

function Picking({ onPick }) {
  useMapEvents({ click: (event) => onPick([event.latlng.lat, event.latlng.lng]) })
  return null
}

// A small map of places (farmer orchards, logistics mills). orchards: shown with their maturity colour; onOpen(id) on a click.
// mills: shown with the mill mark.
// picked / onPick: the place being chosen in a form (a click or a drag moves it)
export default function PlaceMap({ orchards = [], mills = [], onOpen, picked, onPick, focus, label = 'Carte des vergers', className = '' }) {
  const [tilesFailed, setTilesFailed] = useState(false)
  const points = picked ? [picked] : [...orchards, ...mills].filter(({ latitude, longitude }) => latitude != null && longitude != null).map(position)
  return (
    <section className={`place-map ${className}`} aria-label={label}>
      <MapContainer center={SFAX} zoom={10} className="place-map-canvas" scrollWheelZoom={false}>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          eventHandlers={{ tileerror: () => setTilesFailed(true), tileload: () => setTilesFailed(false) }}
        />
        <FollowSize />
        <FitOnce points={points} />
        <Follow focus={focus} />
        {orchards.map((orchard) => (
          <Marker
            key={orchard.id} position={position(orchard)} icon={iconFor(maturityOf(orchard.currentMaturity).color)}
            title={orchard.name} alt={orchard.name} eventHandlers={onOpen ? { click: () => onOpen(orchard.id) } : undefined}
          >
            <Tooltip direction="top" offset={[0, -12]}>{orchard.name} · {maturityOf(orchard.currentMaturity).label}</Tooltip>
          </Marker>
        ))}
        {mills.filter(({ latitude, longitude }) => latitude != null && longitude != null).map((mill) => (
          <Marker
            key={mill.id} position={position(mill)} icon={MILL_ICONS[Boolean(mill.active)]}
            title={mill.name} alt={mill.name} eventHandlers={onOpen ? { click: () => onOpen(mill.id) } : undefined}
          >
            <Tooltip direction="top" offset={[0, -12]}>{mill.name}{mill.active ? '' : ' · désactivé'}</Tooltip>
          </Marker>
        ))}
        {onPick && <Picking onPick={onPick} />}
        {picked && (
          <Marker
            position={picked} icon={iconFor('', true)} draggable={Boolean(onPick)} title="Emplacement du verger" alt="Emplacement du verger"
            eventHandlers={onPick ? { dragend: (event) => { const { lat, lng } = event.target.getLatLng(); onPick([lat, lng]) } } : undefined}
          />
        )}
      </MapContainer>
      {tilesFailed && <p className="place-map-note" role="status">Le fond de carte ne se charge pas. Les vergers restent placés.</p>}
    </section>
  )
}
