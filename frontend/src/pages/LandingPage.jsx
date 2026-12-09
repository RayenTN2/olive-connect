import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import Brand from '../components/Brand.jsx'
import { OliveSeason } from '../components/ui/Season.jsx'
import { MATURITIES } from '../planning/labels.js'
import { PHOTOS } from '../photos.js'
import Photo from '../components/Photo.jsx'
import './LandingPage.css'

// The map library comes in its own chunk, after the page's words and photos
const LandingMap = lazy(() => import('../components/map/LandingMap.jsx'))

const MANIFESTO = 'De la demande de l’agriculteur à la pesée au pressoir, chaque kilo suit le même calendrier : celui de la saison, d’octobre à janvier.'.split(' ')

const STEPS = [
  { photo: PHOTOS.sorting, who: 'Agriculteur', title: 'La demande', text: 'Il demande une récolte planifiée ou urgente pour son verger, et signale la maturité des olives ou un problème.' },
  { photo: PHOTOS.harvest, who: 'Responsable de collecte', title: 'La tournée', text: 'Il valide la demande et compose une tournée d’une journée : vergers, chef d’équipe, ouvriers, bennes et pressoirs.' },
  { photo: PHOTOS.picking, who: 'Chef d’équipe', title: 'Le terrain', text: 'Il suit l’itinéraire de 07:00 à 17:00 et note les kilos récoltés à chaque verger.' },
  { photo: PHOTOS.mill, who: 'Responsable du pressoir', title: 'La pesée', text: 'Il pèse la livraison, note sa qualité ou la refuse, dans la limite de la capacité du jour.' },
]

const RUNG_WIDTHS = [35, 60, 82, 100]
const CREDITED = Object.values(PHOTOS)
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function LandingPage() {
  const [solid, setSolid] = useState(false)
  const [lit, setLit] = useState(0)
  const [step, setStep] = useState(0)
  const manifesto = useRef(null)
  const chapters = useRef(null)
  const band = useRef(null)
  const page = useRef(null)

  // One scroll listener drives the bar, the manifesto, the chapters and the band
  useEffect(() => {
    let frame = 0
    const still = calm()
    const update = () => {
      frame = 0
      const height = window.innerHeight
      setSolid(window.scrollY > height * 0.85)
      const words = manifesto.current.getBoundingClientRect()
      const read = still ? 1 : Math.min(1, Math.max(0, (-words.top / (words.height - height)) * 1.15))
      setLit(Math.round(read * MANIFESTO.length))
      const steps = chapters.current.getBoundingClientRect()
      setStep(Math.min(3, Math.max(0, Math.floor((-steps.top + height * 0.5) / height))))
      if (!still) {
        const image = band.current.querySelector('img')
        image.style.transform = `translateY(${(band.current.getBoundingClientRect().top / height) * -90}px)`
      }
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(frame) }
  }, [])

  // Sections reveal once, when a quarter of them is on screen
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('in'); observer.unobserve(entry.target) }
    }), { threshold: 0.25 })
    page.current.querySelectorAll('[data-reveal]').forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [])

  return (
    <div className="landing" ref={page}>
      <a className="skip" href="#saison">Allez au contenu</a>
      <header className={solid ? 'landing-nav solid' : 'landing-nav'}>
        <Link to="/" aria-label="oliveconnect, accueil"><Brand /></Link>
        <nav aria-label="Accueil">
          <a href="#saison">La saison</a>
          <a href="#carte">La carte des vergers</a>
          <a href="#adherer">Adhérer</a>
        </nav>
        <div className="landing-nav-end">
          <Link to="/connexion" className="pill ghost">Se connecter</Link>
          <Link to="/inscription" className="pill accent">Devenir adhérent</Link>
        </div>
      </header>

      <section className="hero">
        <Photo photo={PHOTOS.branch} className="hero-photo" eager fetchPriority="high" />
        <div className="hero-words">
          <h1>
            <span className="line"><span>Chaque olive</span></span>
            <span className="line"><span>cueillie</span></span>
            <span className="line"><span>au bon jour.</span></span>
          </h1>
          <p>OliveConnect organise la récolte d’une coopérative oléicole de Sfax : demandes des agriculteurs, tournées de collecte, équipes de terrain et pesée au pressoir.</p>
          <div className="hero-buttons">
            <Link to="/inscription" className="pill accent big">Devenir adhérent</Link>
            <a href="#carte" className="pill ghost big">Voir la carte des vergers</a>
          </div>
        </div>
        <OliveSeason className="hero-season" />
      </section>

      <main>
        <section id="saison" className="manifesto" ref={manifesto}>
          <div className="manifesto-stick">
            <p>{MANIFESTO.map((word, index) => <span key={index} className={index < lit ? 'on' : undefined}>{word} </span>)}</p>
          </div>
        </section>

        <section className="chapters" ref={chapters} aria-label="Les quatre étapes d’une récolte">
          <div className="chapters-stage" aria-hidden="true">
            {STEPS.map(({ photo }, index) => (
              <div key={photo.src} className={index <= step ? 'chapter-photo on' : 'chapter-photo'}><Photo photo={photo} sizes="60vw" decorative /></div>
            ))}
            <span className="chapters-count">{step + 1}/4</span>
          </div>
          <ol className="chapters-steps">
            {STEPS.map(({ who, title, text }, index) => (
              <li key={title} className={index === step ? 'on' : undefined}>
                <small>{who}</small>
                <h2>{title}</h2>
                <p>{text}</p>
                <div className="chapter-bar" aria-hidden="true">{STEPS.map((other, done) => <i key={other.title} className={done <= index ? 'done' : undefined} />)}</div>
              </li>
            ))}
          </ol>
        </section>

        <section className="ripeness" data-reveal>
          <div className="ripeness-words">
            <h2>Quatre stades de maturité</h2>
            <p>Les agriculteurs et les capteurs signalent l’état des olives. La collecte voit chaque verger mûrir et planifie la récolte au moment juste.</p>
            <ol className="ladder">
              {Object.values(MATURITIES).map(({ label, color }, index) => (
                <li key={label}><span>{label}</span><b aria-hidden="true"><i style={{ '--width': `${RUNG_WIDTHS[index]}%`, background: color, transitionDelay: `${index * 0.15}s` }} /></b></li>
              ))}
            </ol>
          </div>
          <div className="ripeness-photo"><Photo photo={PHOTOS.ripening} sizes="50vw" /></div>
        </section>

        <section className="band" ref={band}>
          <Photo photo={PHOTOS.nets} decorative />
          <h2>Sous les oliviers, les filets sont prêts.</h2>
        </section>

        <section id="carte" className="map-section" data-reveal>
          <Photo photo={PHOTOS.aerial} className="map-section-ground" decorative />
          <div className="map-section-words">
            <h2>La carte des vergers</h2>
            <p>Chaque point est un verger de la coopérative, coloré selon le dernier stade de maturité signalé. Aucune donnée personnelle n’y figure.</p>
            <ul className="map-legend" aria-label="Légende">
              {Object.values(MATURITIES).map(({ label, color }) => <li key={label}><i style={{ background: color }} aria-hidden="true" />{label}</li>)}
            </ul>
          </div>
          <div className="map-card">
            <Suspense fallback={<div className="map-card-loading" role="status">Chargement de la carte…</div>}>
              <LandingMap />
            </Suspense>
            <span className="map-card-tag">Données fictives de démonstration</span>
          </div>
        </section>

        <section id="adherer" className="join">
          <div className="join-mosaic" data-reveal>
            <div className="join-a"><Photo photo={PHOTOS.leafing} sizes="40vw" /></div>
            <div className="join-b"><Photo photo={PHOTOS.hands} sizes="25vw" /></div>
          </div>
          <div data-reveal>
            <h2>Adhérer à la coopérative</h2>
            <p>L’inscription est réservée aux agriculteurs. Le compte s’ouvre après la vérification de l’adresse e-mail et la validation d’un administrateur.</p>
            <ol className="join-steps">
              <li><strong>Le compte</strong><span>Nom, adresse e-mail, téléphone et mot de passe</span></li>
              <li><strong>Le code</strong><span>Reçu par e-mail, valable 15 minutes</span></li>
              <li><strong>La validation</strong><span>Par un administrateur de la coopérative</span></li>
            </ol>
            <Link to="/inscription" className="pill dark big">Créer mon compte</Link>
          </div>
        </section>

        <section className="closing">
          <div className="closing-words" data-reveal>
            <h2>L’huile commence au verger.</h2>
            <div className="hero-buttons">
              <Link to="/inscription" className="pill dark big">Devenir adhérent</Link>
              <Link to="/connexion" className="pill outline big">Se connecter</Link>
            </div>
          </div>
          <div className="closing-photo"><Photo photo={PHOTOS.oil} sizes="45vw" /></div>
        </section>
      </main>

      <footer className="landing-foot">
        <p>OliveConnect, projet académique : la coopérative et ses données de démonstration sont fictives.</p>
        <p>
          Photos Wikimedia Commons, qui illustrent la récolte sans montrer cette coopérative :{' '}
          {CREDITED.map((photo, index) => (
            <span key={photo.page}>{index > 0 && ', '}<a href={photo.page} target="_blank" rel="noreferrer">{photo.author}</a> ({photo.licence})</span>
          ))}.
        </p>
      </footer>
    </div>
  )
}
