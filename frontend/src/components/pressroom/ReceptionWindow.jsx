import { useState } from 'react'
import { receiveDelivery, rejectDelivery } from '../../api/pressroom.js'
import { useRun } from '../../logistics/useRun.js'
import { formatKg, formatTime } from '../../planning/labels.js'
import { checkReception, checkRefusal, NOTE_MAX, pressroomError, QUALITIES, receptionBody } from '../../pressroom/pressroom.js'
import FormWindow from '../logistics/FormWindow.jsx'
import { Field, Icon } from '../logistics/parts.jsx'
import { useForm } from '../logistics/useForm.jsx'

const SCALE = 'M3 17h14M10 17V4m-6 3h12M4 7l-2 5h4Zm12 0-2 5h4Z'

// Weighing a delivery, or refusing it. delivery: from GET /api/pressroom/deliveries; reopening one already answered corrects it
export default function ReceptionWindow({ delivery, onSaved, onClose }) {
  const refused = delivery.situation === 'REJECTED'
  const [mode, setMode] = useState(refused ? 'reject' : 'receive')
  const { values, errors, set, text, accept, dirty } = useForm({
    weight: delivery.receivedQuantityKg != null && !refused ? String(delivery.receivedQuantityKg) : '',
    quality: delivery.quality ?? '',
    note: delivery.qualityNote ?? '',
    reason: delivery.rejectionReason ?? '',
  })
  const run = useRun(pressroomError)
  const answered = delivery.situation === 'RECEIVED' || refused

  function submit(event) {
    event.preventDefault()
    if (!accept(mode === 'receive' ? checkReception(values) : checkRefusal(values), event.currentTarget)) return
    run.run(async () => onSaved(mode === 'receive'
      ? await receiveDelivery(delivery.tourId, delivery.position, receptionBody(values))
      : await rejectDelivery(delivery.tourId, delivery.position, values.reason.trim())))
  }

  const declared = delivery.deliveredQuantityKg != null ? formatKg(delivery.deliveredQuantityKg) : 'non renseignée'
  return (
    <FormWindow
      label={mode === 'receive' ? 'Réceptionner la livraison' : 'Refuser la livraison'} name={delivery.tourTitle}
      hint={`${delivery.teamLeaderName ?? 'Chef d’équipe non renseigné'}${delivery.arrivedAt ? ` · arrivée à ${formatTime(delivery.arrivedAt)}` : ''}`}
      icon={<Icon path={SCALE} />} submitLabel={mode === 'receive' ? (answered ? 'Enregistrer la correction' : 'Confirmer la réception') : 'Refuser la livraison'}
      busy={run.busy} error={run.error} dirty={dirty} onSubmit={submit} onClose={onClose}
    >
      <dl className="reception-facts">
        <div><dt>Prévue</dt><dd>{formatKg(delivery.allocatedQuantityKg)}</dd></div>
        <div><dt>Déclarée par l’équipe</dt><dd>{declared}</dd></div>
      </dl>
      {mode === 'receive' ? (
        <>
          <Field label="Poids reçu (kg)" hint="Le poids pesé au pressoir" error={errors.weight}>{text('weight', { inputMode: 'decimal', placeholder: '760' })}</Field>
          <fieldset className="type-cards quality-cards">
            <legend>Qualité</legend>
            <div>
              {Object.entries(QUALITIES).map(([quality, label]) => (
                <label key={quality}>
                  <input type="radio" name="quality" value={quality} checked={values.quality === quality} aria-invalid={errors.quality ? true : undefined} onChange={() => set({ quality })} />
                  {label}
                </label>
              ))}
            </div>
            {errors.quality && <span className="field-hint urgent">{errors.quality}</span>}
          </fieldset>
          <Field label="Remarque (facultative)" error={errors.note}>{text('note', { maxLength: NOTE_MAX, placeholder: 'Olives saines, peu de feuilles' })}</Field>
          <button className="button-quiet danger switch-mode" type="button" onClick={() => setMode('reject')}>Refuser la livraison</button>
        </>
      ) : (
        <>
          <p className="muted">Une livraison refusée compte 0 kg reçu. Le responsable de collecte de la tournée est prévenu.</p>
          <Field label="Motif du refus" error={errors.reason}>{text('reason', { maxLength: NOTE_MAX, placeholder: 'Olives moisies' })}</Field>
          <button className="button-quiet switch-mode" type="button" onClick={() => setMode('receive')}>Réceptionner plutôt</button>
        </>
      )}
    </FormWindow>
  )
}
