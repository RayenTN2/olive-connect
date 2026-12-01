// A running tour, in route order: orchards by visit order, then the mills in their listed order
// (TourScheduleCalculationService builds the route line the same way; CollectionTourService enforces it).

export const stopStatusOf = (stop) => stop.status ?? 'PENDING'
export const millStatusOf = (dropOff) => dropOff.status ?? 'PENDING' // saved before mills had a status

export const MILL_STATUSES = { PENDING: 'À venir', ARRIVED: 'Sur place', DELIVERED: 'Déchargé' }

export const isPassed = (stop) => stopStatusOf(stop) === 'COMPLETED' || stopStatusOf(stop) === 'SKIPPED'
export const stopsInOrder = (tour) => [...(tour.stops ?? [])].sort((a, b) => a.visitOrder - b.visitOrder)

// The orchard whose turn it is, or undefined once every orchard is finished or skipped
export const nextStop = (tour) => stopsInOrder(tour).find((stop) => !isPassed(stop))

// Index of the first mill not unloaded yet, -1 when all are
export const nextMillIndex = (tour) => (tour.dropOffs ?? []).findIndex((dropOff) => millStatusOf(dropOff) !== 'DELIVERED')

// Kg unloaded at the mills so far, null when none was recorded
export function deliveredTotal(tour) {
  const recorded = (tour.dropOffs ?? []).filter((dropOff) => dropOff.deliveredQuantityKg != null)
  return recorded.length === 0 ? null : recorded.reduce((sum, dropOff) => sum + dropOff.deliveredQuantityKg, 0)
}

// Kg that may still be unloaded at this mill: harvested (skipped orchards give nothing) minus the other mills' figures
export function leftToUnload(tour, dropOff) {
  const harvested = (tour.stops ?? []).filter((stop) => stopStatusOf(stop) === 'COMPLETED').reduce((sum, stop) => sum + (stop.actualQuantityKg ?? 0), 0)
  const elsewhere = (tour.dropOffs ?? []).filter((other) => other !== dropOff && other.deliveredQuantityKg != null).reduce((sum, other) => sum + other.deliveredQuantityKg, 0)
  return Math.max(0, harvested - elsewhere)
}

const located = ({ latitude, longitude }) => latitude != null && longitude != null
const reached = (place) => (place.oilMillId ? millStatusOf(place) !== 'PENDING' : stopStatusOf(place) !== 'PENDING')
const gap = ([a, b], [c, d]) => (a - c) ** 2 + (b - d) ** 2

// The part of the route line still ahead: cut at the last place reached (an orchard started, finished or
// skipped, a mill arrived at). The line passes every place in order, so each one is looked for after the previous.
export function remainingRoute(tour) {
  const line = tour.routeGeometry ?? []
  const places = [...stopsInOrder(tour), ...(tour.dropOffs ?? [])].filter(located)
  let last = -1
  places.forEach((place, index) => { if (reached(place)) last = index })
  if (last < 0 || line.length < 2) return line
  let cut = 0
  for (const place of places.slice(0, last + 1)) {
    const target = [place.latitude, place.longitude]
    let best = cut
    for (let index = cut; index < line.length; index += 1) {
      if (gap(line[index], target) < gap(line[best], target)) best = index
    }
    cut = best
  }
  const ahead = line.slice(cut)
  return ahead.length < 2 ? [] : ahead
}
