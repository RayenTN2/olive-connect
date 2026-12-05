import { request } from '../auth/api.js'

// AdminImportController (ADMIN only)
const BASE = '/api/admin/imports'
export const getImports = () => request(BASE)
export const runWeatherImport = () => request(`${BASE}/weather/run`, { method: 'POST' })
export const importWeatherFile = (name, rows) => request(`${BASE}/weather/file?${new URLSearchParams({ name })}`, { method: 'POST', body: rows })

// WeatherController (Collection Manager, Admin): the 7 days from `from`
export const getWeather = (from) => request(`/api/weather?${new URLSearchParams({ from })}`)

// Sensor maturity files: read the server's inbox now, or send a file's text (JSON or CSV)
export const runSensorImport = () => request(`${BASE}/maturity/run`, { method: 'POST' })
export const importSensorFile = (name, content) => request(`${BASE}/maturity/file`, { method: 'POST', body: { name, content } })
