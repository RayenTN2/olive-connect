import { Link } from 'react-router'
import Brand from './Brand.jsx'
import '../pages/LoginPage.css'
import '../pages/AccountPages.css'

// The sign-in page's two halves, for the account steps done before signing in
export default function AccountLayout({ title, lead, children }) {
  return (
    <div className="login account-page">
      <section className="login-intro">
        <Link className="brand-home" to="/" aria-label="OliveConnect, page d’accueil"><Brand /></Link>
        <h1>{title}</h1>
        <p className="login-lead">{lead}</p>
        <p className="login-foot">Gestion des collectes oléicoles</p>
      </section>
      <main className="login-work">
        {children}
        <p className="account-back"><Link to="/connexion">Retour à la connexion</Link></p>
      </main>
    </div>
  )
}

// A field of these pages: label inside the box, like the forms of the signed-in spaces
export function AccountField({ label, hint, error, id, children }) {
  const note = error || hint
  return (
    <div className="account-field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && <span id={`${id}-note`} className={error ? 'account-note bad' : 'account-note'}>{note}</span>}
    </div>
  )
}

export function AccountError({ text }) {
  return <div role="alert">{text && <p className="login-message">{text}</p>}</div>
}
