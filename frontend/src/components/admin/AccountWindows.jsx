import { changeRole, createStaff, rejectFarmer } from '../../api/admin.js'
import { adminError, checkRole, checkStaff, STAFF_ROLES, ALL_ROLES, staffBody, staffValues } from '../../admin/admin.js'
import { roleLabel } from '../../auth/roles.js'
import { PASSWORD_MIN } from '../../farmer/forms.js'
import { useRun } from '../../logistics/useRun.js'
import FormWindow from '../logistics/FormWindow.jsx'
import { Field, Icon } from '../logistics/parts.jsx'
import { initials } from '../logistics/names.js'
import { useForm } from '../logistics/useForm.jsx'

const PERSON = 'M10 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 7.5c0-3.3 2.4-5.5 6-5.5s6 2.2 6 5.5'

function Choice({ value, onChange, children, ...props }) {
  return <select {...props} value={value} onChange={(event) => onChange(event.target.value)}>{children}</select>
}

// Active mills to choose from; the current one stays listed even when switched off
function MillChoice({ mills, value, error, onChange }) {
  const shown = mills.filter((mill) => mill.active || mill.id === value)
  return (
    <Field label="Pressoir" hint="Le pressoir où travaille ce responsable" error={error}>
      {(props) => (
        <Choice {...props} value={value} onChange={onChange}>
          <option value="">Choisir un pressoir</option>
          {shown.map((mill) => <option key={mill.id} value={mill.id}>{mill.name}{mill.active ? '' : ' (désactivé)'}</option>)}
        </Choice>
      )}
    </Field>
  )
}

function RoleChoice({ roles, value, error, onChange }) {
  return (
    <Field label="Rôle" error={error}>
      {(props) => (
        <Choice {...props} value={value} onChange={onChange}>
          <option value="">Choisir un rôle</option>
          {roles.map((role) => <option key={role} value={role}>{roleLabel(role)}</option>)}
        </Choice>
      )}
    </Field>
  )
}

// Staff accounts are active at once; farmers register themselves
export function StaffWindow({ mills, onSaved, onClose }) {
  const { values, errors, set, text, accept, dirty } = useForm(staffValues)
  const run = useRun(adminError)
  const name = values.fullName.trim()

  function submit(event) {
    event.preventDefault()
    if (!accept(checkStaff(values), event.currentTarget)) return
    run.run(async () => onSaved(await createStaff(staffBody(values))))
  }

  return (
    <FormWindow
      label="Nouveau compte" name={name} hint="Actif dès l’enregistrement" icon={initials(name) || <Icon path={PERSON} />}
      submitLabel="Créer le compte" busy={run.busy} error={run.error} dirty={dirty} onSubmit={submit} onClose={onClose}
    >
      <Field label="Nom complet" error={errors.fullName}>{text('fullName', { autoComplete: 'off' })}</Field>
      <Field label="Adresse e-mail" error={errors.email}>{text('email', { type: 'email', spellCheck: false })}</Field>
      <div className="field-pair">
        <Field label="Téléphone" error={errors.phone}>{text('phone', { type: 'tel' })}</Field>
        <Field label="Numéro de CIN" hint="8 chiffres" error={errors.cin}>{text('cin', { inputMode: 'numeric', maxLength: 8 })}</Field>
      </div>
      <Field label="Mot de passe provisoire" hint={`${PASSWORD_MIN} caractères au moins, à transmettre à la personne`} error={errors.password}>
        {text('password', { type: 'text', autoComplete: 'new-password', spellCheck: false })}
      </Field>
      <RoleChoice roles={STAFF_ROLES} value={values.role} error={errors.role} onChange={(role) => set({ role })} />
      {values.role === 'MILL_MANAGER' && <MillChoice mills={mills} value={values.oilMillId} error={errors.oilMillId} onChange={(oilMillId) => set({ oilMillId })} />}
    </FormWindow>
  )
}

// Also links a mill manager to its mill
export function RoleWindow({ account, mills, onSaved, onClose }) {
  const { values, errors, set, accept, dirty } = useForm({ role: account.role, oilMillId: account.oilMillId ?? '' })
  const run = useRun(adminError)

  function submit(event) {
    event.preventDefault()
    if (!accept(checkRole(values), event.currentTarget)) return
    run.run(async () => onSaved(await changeRole(account.id, values.role, values.role === 'MILL_MANAGER' ? values.oilMillId : null)))
  }

  return (
    <FormWindow
      label="Changer le rôle" name={account.fullName} hint="La personne devra se reconnecter" icon={initials(account.fullName) || <Icon path={PERSON} />}
      submitLabel="Enregistrer" busy={run.busy} error={run.error} dirty={dirty} onSubmit={submit} onClose={onClose}
    >
      <RoleChoice roles={ALL_ROLES} value={values.role} error={errors.role} onChange={(role) => set({ role })} />
      {values.role === 'MILL_MANAGER' && <MillChoice mills={mills} value={values.oilMillId} error={errors.oilMillId} onChange={(oilMillId) => set({ oilMillId })} />}
    </FormWindow>
  )
}

export function RefuseWindow({ farmer, onSaved, onClose }) {
  const { values, errors, text, accept, dirty } = useForm({ reason: '' })
  const run = useRun(adminError)

  function submit(event) {
    event.preventDefault()
    if (!accept(values.reason.trim() ? {} : { reason: 'Indiquez le motif du refus.' }, event.currentTarget)) return
    run.run(async () => {
      await rejectFarmer(farmer.id, values.reason.trim())
      onSaved()
    })
  }

  return (
    <FormWindow
      label="Refuser l’inscription" name={farmer.fullName} hint="Le motif est affiché à la personne quand elle essaie de se connecter"
      icon={initials(farmer.fullName) || <Icon path={PERSON} />} submitLabel="Refuser l’inscription"
      busy={run.busy} error={run.error} dirty={dirty} onSubmit={submit} onClose={onClose}
    >
      <Field label="Motif du refus" error={errors.reason}>{text('reason', { maxLength: 500, placeholder: 'Pas adhérent de la coopérative' })}</Field>
    </FormWindow>
  )
}
