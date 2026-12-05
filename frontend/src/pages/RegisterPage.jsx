import { useState } from 'react'
import { Link } from 'react-router'
import { register, verifyEmail } from '../api/farmer.js'
import AccountLayout, { AccountError, AccountField } from '../components/AccountLayout.jsx'
import { useForm } from '../components/logistics/useForm.jsx'
import { checkAccount, EMAIL_PATTERN, farmerError, PASSWORD_MIN } from '../farmer/forms.js'
import { useRun } from '../logistics/useRun.js'

const CODE_PATTERN = /^[0-9]{6}$/
const EMPTY = { fullName: '', email: '', phone: '', cin: '', password: '', confirm: '' }

// form → code (sent by email, valid 15 min) → done (waits for an administrator)
export default function RegisterPage() {
  const [step, setStep] = useState('form')
  const { values, errors, set, text, accept } = useForm(EMPTY)
  const [sent, setSent] = useState(false) // this visit sent the form: the code can be sent again
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [codeErrors, setCodeErrors] = useState({})
  const [visible, setVisible] = useState(false)
  const [notice, setNotice] = useState('')
  const run = useRun(farmerError)
  const kind = visible ? 'text' : 'password'

  function send(event) {
    event.preventDefault()
    if (!accept(checkAccount(values), event.currentTarget)) return
    run.run(async () => {
      await register({ ...values, fullName: values.fullName.trim(), email: values.email.trim(), phone: values.phone.trim(), cin: values.cin.trim() })
      setEmail(values.email.trim())
      setSent(true)
      setNotice('')
      setStep('code')
    })
  }

  function resend() {
    setNotice('')
    run.run(async () => {
      await register({ ...values, email })
      setCode('')
      setNotice('Un nouveau code vient d’être envoyé. Seul le dernier est valable.')
    })
  }

  function check(event) {
    event.preventDefault()
    const found = {}
    if (!EMAIL_PATTERN.test(email.trim())) found.email = 'Saisissez l’adresse e-mail de votre inscription.'
    if (!CODE_PATTERN.test(code.trim())) found.code = 'Le code compte 6 chiffres.'
    setCodeErrors(found)
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() => event.target.querySelector('[aria-invalid=true]')?.focus())
      return
    }
    run.run(async () => {
      await verifyEmail(email.trim(), code.trim())
      setStep('done')
    })
  }

  if (step === 'done') {
    return (
      <AccountLayout title="Demande envoyée" lead="Votre adresse e-mail est vérifiée.">
        <div className="account-done" role="status">
          <h2>Il reste une étape</h2>
          <p>Un administrateur de la coopérative doit valider votre compte. Vous pourrez vous connecter dès qu’il sera approuvé.</p>
          <Link className="button" to="/connexion">Aller à la connexion</Link>
        </div>
      </AccountLayout>
    )
  }

  if (step === 'code') {
    return (
      <AccountLayout title="Vérifiez votre adresse" lead="Saisissez le code à 6 chiffres reçu par e-mail. Il est valable 15 minutes.">
        <form className="account-form" noValidate aria-label="Vérification de l’adresse e-mail" onSubmit={check}>
          {sent ? <p className="account-sent">Code envoyé à <strong>{email}</strong></p> : (
            <AccountField label="Adresse e-mail" id="verify-email" error={codeErrors.email}>
              {(props) => <input {...props} type="email" autoComplete="email" spellCheck={false} value={email} onChange={(event) => { setEmail(event.target.value); setCodeErrors({}) }} />}
            </AccountField>
          )}
          <AccountField label="Code de vérification" id="verify-code" error={codeErrors.code}>
            {(props) => <input {...props} className="code-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code} onChange={(event) => { setCode(event.target.value.replace(/\D/g, '')); setCodeErrors({}) }} />}
          </AccountField>
          <AccountError text={run.error} />
          {notice && <p className="login-message info" role="status">{notice}</p>}
          <button className="button" aria-disabled={run.busy}>{run.busy ? 'Vérification…' : 'Vérifier mon adresse'}</button>
          <div className="account-links">
            {sent
              ? <button className="link-button" type="button" aria-disabled={run.busy} onClick={() => !run.busy && resend()}>Renvoyer un code</button>
              : <span>Plus de code ? Recommencez l’inscription : un nouveau code sera envoyé.</span>}
            <button className="link-button" type="button" onClick={() => { run.clearError(); setNotice(''); setStep('form') }}>{sent ? 'Modifier mes informations' : 'S’inscrire'}</button>
          </div>
        </form>
      </AccountLayout>
    )
  }

  return (
    <AccountLayout title="Devenir adhérent" lead="Demandez un compte agriculteur pour enregistrer vos vergers et demander vos récoltes. Un administrateur valide chaque compte.">
      <form className="account-form" noValidate aria-label="Inscription" onSubmit={send}>
        <AccountField label="Nom complet" id="reg-name" error={errors.fullName}>{text('fullName', { autoComplete: 'name' })}</AccountField>
        <AccountField label="Adresse e-mail" id="reg-email" error={errors.email}>{text('email', { type: 'email', autoComplete: 'email', spellCheck: false })}</AccountField>
        <div className="account-pair">
          <AccountField label="Téléphone" id="reg-phone" error={errors.phone}>{text('phone', { type: 'tel', autoComplete: 'tel' })}</AccountField>
          <AccountField label="Numéro de CIN" id="reg-cin" hint="8 chiffres" error={errors.cin}>{text('cin', { inputMode: 'numeric', maxLength: 8 })}</AccountField>
        </div>
        <AccountField label="Mot de passe" id="reg-password" hint={`${PASSWORD_MIN} caractères au moins`} error={errors.password}>
          {(props) => <input {...props} type={kind} autoComplete="new-password" value={values.password} onChange={(event) => set({ password: event.target.value })} />}
        </AccountField>
        <AccountField label="Confirmer le mot de passe" id="reg-confirm" error={errors.confirm}>
          {(props) => <input {...props} type={kind} autoComplete="new-password" value={values.confirm} onChange={(event) => set({ confirm: event.target.value })} />}
        </AccountField>
        <label className="account-check"><input type="checkbox" checked={visible} onChange={() => setVisible(!visible)} /> Afficher les mots de passe</label>
        <AccountError text={run.error} />
        <button className="button" aria-disabled={run.busy}>{run.busy ? 'Envoi…' : 'Envoyer ma demande'}</button>
        <div className="account-links">
          <button className="link-button" type="button" onClick={() => { run.clearError(); setSent(false); setStep('code') }}>J’ai déjà reçu un code</button>
        </div>
      </form>
    </AccountLayout>
  )
}
