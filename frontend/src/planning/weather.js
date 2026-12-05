import { getWeather } from '../api/imports.js'
import { rememberItem } from './useLoad.js'

// The 7 forecast days from `from` (yyyy-MM-dd), every orchard. Information only: no planning rule reads it.
export const loadWeather = rememberItem('weather', (from) => getWeather(from))

// WMO codes Open-Meteo uses
const SKIES = {
  0: 'Ensoleillé', 1: 'Plutôt ensoleillé', 2: 'Partiellement nuageux', 3: 'Couvert', 45: 'Brouillard', 48: 'Brouillard givrant',
  51: 'Bruine légère', 53: 'Bruine', 55: 'Bruine dense', 56: 'Bruine verglaçante', 57: 'Bruine verglaçante dense',
  61: 'Pluie faible', 63: 'Pluie', 65: 'Pluie forte', 66: 'Pluie verglaçante', 67: 'Pluie verglaçante forte',
  71: 'Neige faible', 73: 'Neige', 75: 'Neige forte', 77: 'Grains de neige',
  80: 'Averses faibles', 81: 'Averses', 82: 'Averses violentes', 85: 'Averses de neige', 86: 'Averses de neige fortes',
  95: 'Orage', 96: 'Orage avec grêle', 99: 'Orage avec forte grêle',
}
export const skyOf = (code) => SKIES[code] ?? 'Temps inconnu'

export const forecastOf = (forecasts, orchardId) => (forecasts ?? [])
  .filter((forecast) => forecast.orchardId === orchardId)
  .sort((a, b) => a.day.localeCompare(b.day))

const round = (value) => Math.round(value).toLocaleString('fr-FR')
const decimal = (value) => value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })

// "18° / 9° · Pluie · 12,4 mm · vent 41 km/h"
export function weatherText(forecast) {
  const parts = [`${round(forecast.temperatureMaxC)}° / ${round(forecast.temperatureMinC)}°`, skyOf(forecast.weatherCode)]
  if (forecast.precipitationMm > 0) parts.push(`${decimal(forecast.precipitationMm)} mm`)
  parts.push(`vent ${round(forecast.windMaxKmh)} km/h`)
  return parts.join(' · ')
}

// When the newest of these forecasts was fetched
export const fetchedAt = (forecasts) => forecasts.reduce((latest, { fetchedAt: at }) => (!latest || at > latest ? at : latest), null)
