import { Link } from 'react-router'
import CountUp from './CountUp.jsx'

/** A headline figure that counts up. of: the whole it belongs to ("12 sur 20"). to: makes the card a link */
export default function Figure({ value, format = String, of, label, to }) {
  const body = (
    <>
      <strong><CountUp value={value} format={format} />{of != null && <small> sur {format(of)}</small>}</strong>
      <span>{label}</span>
    </>
  )
  return to ? <Link className="figure figure-link" to={to}>{body}</Link> : <div className="figure">{body}</div>
}
