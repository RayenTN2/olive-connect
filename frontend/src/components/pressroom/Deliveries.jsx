import SortableTable from '../SortableTable.jsx'
import { formatDate, formatInstant, formatKg, formatTime } from '../../planning/labels.js'
import { tunisDay } from '../../planning/tours.js'
import { canAnswer, QUALITIES, SITUATION, SITUATION_CHIP } from '../../pressroom/pressroom.js'

const COLUMNS = [[null, 'Départ'], [null, 'Tournée'], [null, 'Chef d’équipe'], [null, 'Prévue'], [null, 'Déclarée'], [null, 'Reçue'], [null, 'Situation'], [null, '']]
const NUMERIC = []

// The account is linked to no mill: nothing here can work until an administrator links it
export function Unlinked() {
  return <div className="notice" role="alert"><p>Votre compte n’est relié à aucun pressoir. Demandez à un administrateur de le relier.</p></div>
}

function received(delivery) {
  if (delivery.situation === 'REJECTED') return <span title={delivery.rejectionReason}>Refusée : {delivery.rejectionReason}</span>
  if (delivery.receivedQuantityKg == null) return '—'
  return `${formatKg(delivery.receivedQuantityKg)}${delivery.quality ? `, ${QUALITIES[delivery.quality].toLowerCase()}` : ''}`
}

// onAnswer(delivery): open the reception window
export default function DeliveryTable({ deliveries, onAnswer }) {
  return (
    <SortableTable columns={COLUMNS} numeric={NUMERIC} filters={{}} onSort={() => {}}>
      {deliveries.map((delivery) => (
        <tr key={`${delivery.tourId}-${delivery.position}`}>
          <td>
            {delivery.plannedStartTime ? formatDate(tunisDay(delivery.plannedStartTime)) : '—'}
            <span className="muted cell-note">{delivery.arrivedAt ? `Arrivée ${formatTime(delivery.arrivedAt)}` : delivery.estimatedArrival ? `Prévue ${formatTime(delivery.estimatedArrival)}` : ''}</span>
          </td>
          <td>{delivery.tourTitle}</td>
          <td>{delivery.teamLeaderName ?? 'Non renseigné'}</td>
          <td>{formatKg(delivery.allocatedQuantityKg)}</td>
          <td>{delivery.deliveredQuantityKg != null ? formatKg(delivery.deliveredQuantityKg) : '—'}</td>
          <td>{received(delivery)}{delivery.receivedAt && <span className="muted cell-note">le {formatInstant(delivery.receivedAt)}</span>}</td>
          <td><span className={`tour-status ${SITUATION_CHIP[delivery.situation]}`}>{SITUATION[delivery.situation]}</span></td>
          <td>
            {canAnswer(delivery) && (
              <button className={delivery.situation === 'ARRIVED' ? 'button small' : 'button-quiet'} type="button" onClick={() => onAnswer(delivery)}>
                {delivery.situation === 'ARRIVED' ? 'Réceptionner' : 'Corriger'}
              </button>
            )}
          </td>
        </tr>
      ))}
    </SortableTable>
  )
}
