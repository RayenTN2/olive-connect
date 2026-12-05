import { useState } from 'react'
import { Link } from 'react-router'
import { forgotPassword, resetPassword } from '../api/farmer.js'
import AccountLayout, { AccountError, AccountField } from '../components/AccountLayout.jsx'
import { checkPassword, EMAIL_PATTERN, farmerError, PASSWORD_MIN } from '../farmer/forms.js'
import { useRun } from '../logistics/useRun.js'

const focusFirstError = (form) => requestAnimationFrame(() => form.querySelector('[aria-invalid=true]')?.focus())

// email → code + new password → done. The backend answers the same whether the account exists or not
export default function ResetPasswordPage() {
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [visible, setVisible] = useState(false)
  const [errors, setErrors] = useState({})
  const run = useRun(farmerError)
  const typed = (setValue, field) => (event) => {
    setValue(field === 'code' ? event.target.value.replace(/\D/g, '') : event.target.value)
    setErrors({})
  }

  function ask(event) {
    event.preventDefault()
    if (!EMAIL_PATTERN.test(email.trim())) {
      setErrors({ email: email.trim() ? 'Cette adresse e-mail est incomplète. Exemple : nom@exemple.tn' : 'Saisissez votre adresse e-mail.' })
      return focusFirstError(event.currentTarget)
    }
    run.run(async () => {
      await forgotPassword(email.trim())
      setStep('code')
    })
  }

  function change(event) {
    event.preventDefault()
    const found = { ...(/^[0-9]{6}$/.test(code) ? {} : { code: 'Le code compte 6 chiffres.' }), ...checkPassword({ password, confirm }) }
    setErrors(found)
    if (Object.keys(found).length > 0) return focusFirstError(event.currentTarget)
    run.run(async () => {
      await resetPassword(email.trim(), code, password)
      setStep('done')
    })
  }

  if (step === 'done') {
    return (
      <AccountLayout title="Mot de passe changé" lead="Vous pouvez vous connecter avec votre nouveau mot de passe.">
        <div className="account-done" role="status">
          <Link className="button" to="/connexion">Aller à la connexion</Link>
        </div>
      </AccountLayout>
    )
  }

  if (step === 'code') {
    return (
      <AccountLayout title="Nouveau mot de passe" lead="Si un compte existe pour cette adresse, un code à 6 chiffres vient d’y être envoyé. Il est valable 15 minutes.">
        <form className="account-form" noValidate aria-label="Nouveau mot de passe" onSubmit={change}>
          <p className="account-sent">Code envoyé à <strong>{email.trim()}</strong></p>
          <AccountField label="Code reçu par e-mail" id="reset-code" error={errors.code}>
            {(props) => <input {...props} className="code-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code} onChange={typed(setCode, 'code')} />}
          </AccountField>
          <AccountField label="Nouveau mot de passe" id="reset-password" hint={`${PASSWORD_MIN} caractères au moins`} error={errors.password}>
            {(props) => <input {...props} type={visible ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={typed(setPassword)} />}
          </AccountField>
          <AccountField label="Confirmer le mot de passe" id="reset-confirm" error={errors.confirm}>
            {(props) => <input {...props} type={visible ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={typed(setConfirm)} />}
          </AccountField>
          <label className="account-check"><input type="checkbox" checked={visible} onChange={() => setVisible(!visible)} /> Afficher les mots de passe</label>
          <AccountError text={run.error} />
          <button className="button" aria-disabled={run.busy}>{run.busy ? 'Enregistrement…' : 'Changer le mot de passe'}</button>
          <div className="account-links">
            <button className="link-button" type="button" onClick={() => { run.clearError(); setStep('email') }}>Recevoir un nouveau code</button>
          </div>
        </form>
      </AccountLayout>
    )
  }

  return (
    <AccountLayout title="Mot de passe oublié" lead="Saisissez l’adresse e-mail de votre compte : nous vous enverrons un code pour choisir un nouveau mot de passe.">
      <form className="account-form" noValidate aria-label="Mot de passe oublié" onSubmit={ask}>
        <AccountField label="Adresse e-mail" id="reset-email" error={errors.email}>
          {(props) => <input {...props} type="email" autoComplete="email" spellCheck={false} autoFocus value={email} onChange={typed(setEmail)} />}
        </AccountField>
        <AccountError text={run.error} />
        <button className="button" aria-disabled={run.busy}>{run.busy ? 'Envoi…' : 'Recevoir un code'}</button>
      </form>
    </AccountLayout>
  )
}
