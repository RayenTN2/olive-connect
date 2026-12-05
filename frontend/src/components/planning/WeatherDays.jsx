import { useState } from 'react'
import { formatInstant, formatTime } from '../../planning/labels.js'
import { tunisDay } from '../../planning/tours.js'
import { fetchedAt, forecastOf, loadWeather, weatherText } from '../../planning/weather.js'
import { useLoad } from '../../planning/useLoad.js'

const dayFormat = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const dayLabel = (day) => dayFormat.format(new Date(`${day}T00:00:00Z`))

// Open-Meteo's data is under CC BY 4.0: it is credited wherever it is shown
export function WeatherCredit({ forecasts }) {
  const at = fetchedAt(forecasts)
  return (
    <p className="muted weather-credit">
      Météo : <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a> (CC BY 4.0)
      {at && `, mise à jour le ${formatInstant(at)} à ${formatTime(at)}`}. À titre indicatif.
    </p>
  )
}

// The orchard's next 7 days, in the planning panel
export function OrchardWeather({ orchardId }) {
  const [today] = useState(() => tunisDay(Date.now())) // fixed while the panel is open
  const weather = useLoad(today, loadWeather)
  const days = forecastOf(weather.data, orchardId)
  return (
    <>
      <h2>Météo</h2>
      {weather.error && <p className="muted">La météo n’a pas pu être chargée.</p>}
      {weather.data && days.length === 0 && <p className="muted">Pas encore de prévision pour ce verger.</p>}
      {days.length > 0 && (
        <>
          <dl className="facts weather-days">
            {days.map((forecast) => <div key={forecast.day}><dt>{dayLabel(forecast.day)}</dt><dd>{weatherText(forecast)}</dd></div>)}
          </dl>
          <WeatherCredit forecasts={days} />
        </>
      )}
    </>
  )
}
