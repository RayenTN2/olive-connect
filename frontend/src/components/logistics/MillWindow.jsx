import { createMill, updateMill } from '../../api/logistics.js'
import { getOilMills } from '../../api/planning.js'
import { ADDRESS_MAX, checkMill, millBody, millError, millValues, NAME_MAX, sameMill } from '../../logistics/mills.js'
import { saveChange, saveNew } from '../../logistics/save.js'
import { useRun } from '../../logistics/useRun.js'
import PlaceMap from '../map/PlaceMap.jsx'
import FormWindow from './FormWindow.jsx'
import { Field, Icon } from './parts.jsx'
import { useForm } from './useForm.jsx'

export const MILL_ICON = 'M3 17V8l4.5 3V8l4.5 3V4h5v13Zm3.5-3.5h1m3.5 0h1'
const formatCoordinate = (value) => Number(value).toFixed(5).replace('.', ',')

// mill: null for a new one; read: the mill as it is now, for an existing one
export default function MillWindow({ mill, read, onSaved, onChangedElsewhere, onClose }) {
  const { values, errors, set, setValues, text, accept, dirty } = useForm(millValues(mill))
  const run = useRun(millError)
  const placed = values.latitude !== '' && values.longitude !== '' ? [Number(values.latitude), Number(values.longitude)] : null
  const place = ([latitude, longitude]) => set({ latitude: latitude.toFixed(6), longitude: longitude.toFixed(6) })

  function submit(event) {
    event.preventDefault()
    if (!accept(checkMill(values), event.currentTarget)) return
    const body = millBody(values)
    run.run(async () => {
      try {
        onSaved(mill
          ? await saveChange({ base: mill, read, send: () => updateMill(mill.id, body), matches: sameMill(body) })
          : await saveNew({ list: getOilMills, send: () => createMill(body), matches: sameMill(body) }))
      } catch (failure) {
        if (failure.current) {
          setValues(millValues(failure.current))
          onChangedElsewhere?.(failure.current)
        }
        throw failure
      }
    })
  }

  return (
    <FormWindow
      label={mill ? 'Modifier le pressoir' : 'Nouveau pressoir'} name={values.name.trim()} hint={mill ? 'Modifier les informations' : 'Actif dès l’enregistrement'}
      icon={<Icon path={MILL_ICON} />} submitLabel={mill ? 'Enregistrer' : 'Ajouter le pressoir'}
      busy={run.busy} error={run.error} dirty={dirty} onSubmit={submit} onClose={onClose}
    >
      <Field label="Nom du pressoir" error={errors.name}>{text('name', { maxLength: NAME_MAX, placeholder: 'Huilerie Centrale' })}</Field>
      <Field label="Adresse (facultative)" error={errors.address}>{text('address', { maxLength: ADDRESS_MAX, placeholder: 'Route de Tunis, Sfax' })}</Field>
      <Field label="Capacité de traitement (kg par jour)" hint="Quantité totale que le pressoir peut recevoir des tournées en une journée" error={errors.capacity}>
        {text('capacity', { inputMode: 'decimal', placeholder: '5000' })}
      </Field>
      <fieldset className="place-field" aria-describedby="mill-place-note">
        <legend>Emplacement</legend>
        <PlaceMap picked={placed} onPick={place} label="Choisir l’emplacement du pressoir" className="small" />
        <div className="place-tools">
          <span className="muted">{placed ? `${formatCoordinate(placed[0])} · ${formatCoordinate(placed[1])}` : 'Touchez la carte pour placer le pressoir'}</span>
        </div>
        <p id="mill-place-note" className={errors.location ? 'field-hint urgent' : 'field-hint muted'}>
          {errors.location || 'Vous pouvez déplacer le repère pour l’ajuster.'}
        </p>
      </fieldset>
    </FormWindow>
  )
}
