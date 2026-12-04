import { useState } from 'react'
import { createHarvestRequest, createOrchard, getMyMaturityReports, getMyOrchards, getMyProblems, getMyRequests, reportMaturity, reportProblem, updateOrchard } from '../../api/farmer.js'
import { checkMaturity, checkOrchard, checkProblem, checkRequest, DESCRIPTION_MAX, farmerError, NOTES_MAX, orchardBody, orchardValues, requestBody, sameOrchard } from '../../farmer/forms.js'
import { activeRequestOf, byName, formatCoordinates } from '../../farmer/lists.js'
import { saveChange, saveNew } from '../../logistics/save.js'
import { useRun } from '../../logistics/useRun.js'
import { revalidate } from '../../planning/cache.js'
import { MATURITIES, PROBLEMS, REQUEST_TYPES } from '../../planning/labels.js'
import { tunisDay } from '../../planning/tours.js'
import FormWindow from '../logistics/FormWindow.jsx'
import { Field, Icon } from '../logistics/parts.jsx'
import { useForm } from '../logistics/useForm.jsx'
import { ICONS } from '../../farmer/icons.js'
import PlaceMap from '../map/PlaceMap.jsx'

// Reads these lists again and keeps showing them meanwhile (a page on screen never goes blank)
const refreshAll = (...ids) => ids.forEach(revalidate)


// A select and a text area look like the window's inputs
function Choice({ value, onChange, children, ...props }) {
  return <select {...props} value={value} onChange={(event) => onChange(event.target.value)}>{children}</select>
}

function LongText({ value, max, onChange, ...props }) {
  return (
    <>
      <textarea {...props} rows={3} value={value} maxLength={max} onChange={(event) => onChange(event.target.value)} />
      <span className="field-count muted" aria-hidden="true">{value.length} / {max}</span>
    </>
  )
}

function OrchardChoice({ orchards, value, error, onChange, disabledFor }) {
  return (
    <Field label="Verger" error={error}>
      {(props) => (
        <Choice {...props} value={value} onChange={onChange}>
          <option value="">Choisir un verger</option>
          {[...orchards].sort(byName).map((orchard) => {
            const why = disabledFor?.(orchard)
            return <option key={orchard.id} value={orchard.id} disabled={Boolean(why)}>{orchard.name}{why ? ` (${why})` : ''}</option>
          })}
        </Choice>
      )}
    </Field>
  )
}

const LOCATE_ERRORS = {
  1: 'Votre navigateur a refusé la position. Placez le verger sur la carte.',
  unsupported: 'Ce navigateur ne donne pas la position. Placez le verger sur la carte.',
}

// orchard: null for a new one
export function OrchardWindow({ orchard, onSaved, onClose }) {
  const { values, errors, set, setValues, text, accept, dirty } = useForm(orchardValues(orchard))
  const run = useRun(farmerError)
  const [locating, setLocating] = useState(false)
  const [locateError, setLocateError] = useState('')
  const [focus, setFocus] = useState(null)
  const placed = values.latitude !== '' && values.longitude !== '' ? [Number(values.latitude), Number(values.longitude)] : null
  const place = ([latitude, longitude]) => set({ latitude: latitude.toFixed(6), longitude: longitude.toFixed(6) })

  function locate() {
    setLocateError('')
    if (!navigator.geolocation) return setLocateError(LOCATE_ERRORS.unsupported)
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false)
        place([coords.latitude, coords.longitude])
        setFocus([coords.latitude, coords.longitude])
      },
      (failure) => {
        setLocating(false)
        setLocateError(LOCATE_ERRORS[failure.code] ?? 'Votre position n’a pas pu être trouvée. Placez le verger sur la carte.')
      },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  function submit(event) {
    event.preventDefault()
    if (!accept(checkOrchard(values), event.currentTarget)) return
    const body = orchardBody(values)
    run.run(async () => {
      try {
        const saved = orchard
          ? await saveChange({ base: orchard, read: async () => (await getMyOrchards()).find(({ id }) => id === orchard.id) ?? null, send: () => updateOrchard(orchard.id, body), matches: sameOrchard(body) })
          : await saveNew({ list: getMyOrchards, send: () => createOrchard(body), matches: sameOrchard(body) })
        refreshAll('farmer-orchards')
        onSaved(saved)
      } catch (failure) {
        if (failure.current) setValues(orchardValues(failure.current))
        throw failure
      }
    })
  }

  return (
    <FormWindow
      label={orchard ? 'Modifier le verger' : 'Nouveau verger'} name={values.name.trim()} hint={orchard ? 'Modifier les informations' : 'Visible par la coopérative dès l’enregistrement'}
      icon={<Icon path={ICONS.orchard} />} submitLabel={orchard ? 'Enregistrer' : 'Ajouter le verger'}
      busy={run.busy} error={run.error} dirty={dirty} onSubmit={submit} onClose={onClose}
    >
      <Field label="Nom du verger" error={errors.name}>{text('name', { placeholder: 'Oliveraie de la route de Tunis' })}</Field>
      <div className="field-pair">
        <Field label="Surface (hectares)" error={errors.surface}>{text('surface', { inputMode: 'decimal', placeholder: '2,5' })}</Field>
        <Field label="Nombre d’arbres" error={errors.trees}>{text('trees', { inputMode: 'numeric', placeholder: '120' })}</Field>
      </div>
      <Field label="Variétés d’olives" hint="Séparées par des virgules, par exemple : Chemlali, Chétoui" error={errors.varieties}>{text('varieties')}</Field>
      <fieldset className="place-field" aria-describedby="place-note">
        <legend>Emplacement</legend>
        <PlaceMap picked={placed} onPick={place} focus={focus} label="Choisir l’emplacement du verger" className="small" />
        <div className="place-tools">
          <button className="button-quiet" type="button" aria-disabled={locating} aria-invalid={errors.location ? true : undefined} onClick={() => !locating && locate()}>
            <Icon path="M10 17.5s5.5-5.2 5.5-9.5a5.5 5.5 0 0 0-11 0c0 4.3 5.5 9.5 5.5 9.5Zm0-7.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />
            {locating ? 'Recherche de la position…' : 'Utiliser ma position'}
          </button>
          <span className="muted">{placed ? formatCoordinates(...placed) : 'Touchez la carte pour placer le verger'}</span>
        </div>
        <p id="place-note" className={errors.location || locateError ? 'field-hint urgent' : 'field-hint muted'} role={locateError ? 'alert' : undefined}>
          {locateError || errors.location || 'Vous pouvez déplacer le repère pour l’ajuster.'}
        </p>
      </fieldset>
    </FormWindow>
  )
}

// orchardId: the orchard already chosen, when opened from it
export function RequestWindow({ orchards, requests, orchardId = '', onSaved, onClose }) {
  const [today] = useState(() => tunisDay(Date.now()))
  const { values, errors, set, accept, dirty } = useForm({ orchardId, requestType: 'PLANNED', preferredDate: '', quantity: '', notes: '' })
  const run = useRun(farmerError)

  function submit(event) {
    event.preventDefault()
    if (!accept(checkRequest(values, today), event.currentTarget)) return
    const body = requestBody(values)
    run.run(async () => {
      const saved = await saveNew({ list: getMyRequests, send: () => createHarvestRequest(body), matches: (item) => item.orchardId === body.orchardId && item.status === 'PENDING' })
      refreshAll('farmer-requests', 'farmer-orchards')
      onSaved(saved)
    })
  }

  return (
    <FormWindow
      label="Demander une récolte" hint="La coopérative examine chaque demande" icon={<Icon path={ICONS.request} />} submitLabel="Envoyer la demande"
      busy={run.busy} error={run.error} dirty={dirty} onSubmit={submit} onClose={onClose}
    >
      <OrchardChoice orchards={orchards} value={values.orchardId} error={errors.orchardId} onChange={(id) => set({ orchardId: id })} disabledFor={(orchard) => activeRequestOf(requests, orchard.id) && 'demande en cours'} />
      <fieldset className="type-cards two">
        <legend>Type de récolte</legend>
        <div>
          {Object.entries(REQUEST_TYPES).map(([type, label]) => (
            <label key={type}>
              <input type="radio" name="requestType" value={type} checked={values.requestType === type} onChange={() => set({ requestType: type })} />
              <strong>{label}</strong>
              <span className="muted">{type === 'PLANNED' ? 'À une date choisie' : 'Dès que possible'}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="field-pair">
        <Field label={values.requestType === 'PLANNED' ? 'Date souhaitée' : 'Date souhaitée (facultative)'} error={errors.preferredDate}>
          {(props) => <input {...props} type="date" min={today} value={values.preferredDate} onChange={(event) => set({ preferredDate: event.target.value })} />}
        </Field>
        <Field label="Quantité estimée, kg" hint="Elle sert à prévoir les ouvriers, les bennes et le pressoir" error={errors.quantity}>
          {(props) => <input {...props} type="text" inputMode="decimal" autoComplete="off" placeholder="800" value={values.quantity} onChange={(event) => set({ quantity: event.target.value })} />}
        </Field>
      </div>
      <Field label="Remarques (facultatives)" error={errors.notes}>{(props) => <LongText {...props} value={values.notes} max={NOTES_MAX} onChange={(notes) => set({ notes })} />}</Field>
    </FormWindow>
  )
}

export function MaturityWindow({ orchards, orchardId = '', onSaved, onClose }) {
  const { values, errors, set, accept, dirty } = useForm({ orchardId, maturityLevel: '', notes: '' })
  const run = useRun(farmerError)

  function submit(event) {
    event.preventDefault()
    if (!accept(checkMaturity(values), event.currentTarget)) return
    const body = { orchardId: values.orchardId, maturityLevel: values.maturityLevel, notes: values.notes.trim() || null }
    run.run(async () => {
      const saved = await saveNew({ list: getMyMaturityReports, send: () => reportMaturity(body), matches: (item) => item.orchardId === body.orchardId && item.maturityLevel === body.maturityLevel })
      refreshAll('farmer-maturity', 'farmer-orchards')
      onSaved(saved)
    })
  }

  return (
    <FormWindow
      label="Signaler la maturité" hint="Votre observation aide à planifier la récolte" icon={<Icon path={ICONS.maturity} />} submitLabel="Envoyer"
      busy={run.busy} error={run.error} dirty={dirty} onSubmit={submit} onClose={onClose}
    >
      <OrchardChoice orchards={orchards} value={values.orchardId} error={errors.orchardId} onChange={(id) => set({ orchardId: id })} />
      <fieldset className="type-cards">
        <legend>Niveau de maturité</legend>
        <div>
          {Object.entries(MATURITIES).map(([level, { label, color }]) => (
            <label key={level}>
              <input type="radio" name="maturityLevel" value={level} checked={values.maturityLevel === level} aria-invalid={errors.maturityLevel ? true : undefined} onChange={() => set({ maturityLevel: level })} />
              <span className="maturity-dot" style={{ background: color }} aria-hidden="true" />
              {label}
            </label>
          ))}
        </div>
        {errors.maturityLevel && <span className="field-hint urgent">{errors.maturityLevel}</span>}
      </fieldset>
      <Field label="Remarques (facultatives)" error={errors.notes}>{(props) => <LongText {...props} value={values.notes} max={NOTES_MAX} onChange={(notes) => set({ notes })} />}</Field>
    </FormWindow>
  )
}

export function ProblemWindow({ orchards, orchardId = '', onSaved, onClose }) {
  const { values, errors, set, accept, dirty } = useForm({ orchardId, problemType: '', description: '' })
  const run = useRun(farmerError)
  const orchard = orchards.find(({ id }) => id === values.orchardId)

  function submit(event) {
    event.preventDefault()
    if (!accept(checkProblem(values), event.currentTarget)) return
    const body = { orchardId: values.orchardId, problemType: values.problemType, description: values.description.trim() }
    run.run(async () => {
      const saved = await saveNew({ list: getMyProblems, send: () => reportProblem(body), matches: (item) => item.orchardId === body.orchardId && item.description === body.description })
      refreshAll('farmer-problems')
      onSaved(saved)
    })
  }

  return (
    <FormWindow
      label="Signaler un problème" hint="Les responsables de collecte sont prévenus aussitôt" icon={<Icon path={ICONS.problem} />} submitLabel="Envoyer le signalement"
      busy={run.busy} error={run.error} dirty={dirty} onSubmit={submit} onClose={onClose}
    >
      <OrchardChoice orchards={orchards} value={values.orchardId} error={errors.orchardId} onChange={(id) => set({ orchardId: id })} />
      <Field label="Type de problème" error={errors.problemType}>
        {(props) => (
          <Choice {...props} value={values.problemType} onChange={(problemType) => set({ problemType })}>
            <option value="">Choisir</option>
            {Object.entries(PROBLEMS).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
          </Choice>
        )}
      </Field>
      <Field label="Description" hint="Ce que vous observez, depuis quand, sur quelle partie du verger" error={errors.description}>
        {(props) => <LongText {...props} value={values.description} max={DESCRIPTION_MAX} onChange={(description) => set({ description })} />}
      </Field>
      {orchard && <p className="muted window-note">Le signalement est localisé à l’emplacement du verger ({formatCoordinates(orchard.latitude, orchard.longitude)}).</p>}
    </FormWindow>
  )
}
