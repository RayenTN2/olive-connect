import { useEffect, useRef, useState } from 'react'
import { importSensorFile, importWeatherFile, runSensorImport, runWeatherImport } from '../../api/imports.js'
import { getOrchards } from '../../api/planning.js'
import { DATA_TYPES, durationText, IMPORT_CHIP, IMPORT_STATUSES, importError, isActive, loadImports, readWeatherFile, sensorResult, sensorTemplate, triggeredLabel } from '../../admin/imports.js'
import { LoadError, Skeleton } from '../../components/logistics/parts.jsx'
import SortableTable from '../../components/SortableTable.jsx'
import { useRun } from '../../logistics/useRun.js'
import { revalidate } from '../../planning/cache.js'
import { formatInstant, formatNumber, formatTime } from '../../planning/labels.js'
import { useLoad } from '../../planning/useLoad.js'
import '../PlanningPage.css' // shared pieces: notices, loading
import '../ToursPage.css'
import './Admin.css'

const COLUMNS = [[null, 'Données'], [null, 'Source'], [null, 'Lancé par'], [null, 'Début'], [null, 'Durée'], [null, 'Importées'], [null, 'Rejetées'], [null, 'Statut'], [null, '']]
const REFRESH_MS = 3000

const when = (instant) => `${formatInstant(instant)}, ${formatTime(instant)}`

function download(name, text) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  link.download = name
  link.click()
  URL.revokeObjectURL(link.href)
}

// #55: external data loaded by the app, and how each load went
export default function ImportsPage() {
  const imports = useLoad('', loadImports)
  const [openId, setOpenId] = useState(null)
  const [notice, setNotice] = useState('')
  const [fileError, setFileError] = useState('')
  const fileRef = useRef(null)
  const sensorFileRef = useRef(null)
  const run = useRun(importError)
  const going = imports.data?.some(isActive) ?? false
  const runningOf = (type) => imports.data?.some((item) => item.dataType === type && isActive(item)) ?? false
  const weatherGoing = runningOf('WEATHER')
  const sensorsGoing = runningOf('MATURITY_SENSORS')

  // While an import runs, the history follows it
  useEffect(() => {
    if (!going) return undefined
    const timer = setInterval(() => revalidate('admin-imports'), REFRESH_MS)
    return () => clearInterval(timer)
  }, [going])

  const startWeather = () => run.run(async () => {
    setNotice('')
    await runWeatherImport()
    setNotice('Import météo lancé. Il prend quelques secondes ; la liste se met à jour seule.')
    revalidate('admin-imports')
  })

  async function uploadFile(event) {
    const file = event.target.files[0]
    event.target.value = '' // the same file can be chosen again
    if (!file) return
    setNotice('')
    const { rows, error } = readWeatherFile(await file.text())
    setFileError(error ?? '')
    if (error) return
    run.run(async () => {
      const done = await importWeatherFile(file.name, rows)
      setOpenId(done.id)
      setNotice(done.status === 'COMPLETED'
        ? `Fichier importé : ${formatNumber(done.importedCount)} prévisions gardées, ${formatNumber(done.rejectedCount)} rejetées.`
        : `L’import du fichier a échoué : ${done.errorMessage}`)
      revalidate('admin-imports')
    })
  }

  const readInbox = () => run.run(async () => {
    setNotice('')
    const runs = await runSensorImport()
    if (runs.length > 0) setOpenId(runs[runs.length - 1].id)
    setNotice(runs.length === 0 ? 'Aucun fichier en attente dans le dossier des capteurs.' : runs.map(sensorResult).join(' '))
    revalidate('admin-imports')
  })

  async function uploadSensorFile(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    setNotice('')
    setFileError('')
    const content = await file.text()
    run.run(async () => {
      const done = await importSensorFile(file.name, content)
      setOpenId(done.id)
      setNotice(sensorResult(done))
      revalidate('admin-imports')
    })
  }

  // A file to fill in, with every orchard's id: the Admin only types the sensor and the level
  const template = () => run.run(async () => {
    const now = new Date().toISOString().slice(0, 19) + 'Z'
    download('modele-capteurs.csv', sensorTemplate(await getOrchards(), now))
  })

  const opened = imports.data?.find((item) => item.id === openId)

  return (
    <main className="page">
      <div className="page-head">
        <h1>Imports</h1>
        <button className="button-quiet" type="button" onClick={imports.retry}>Actualiser</button>
      </div>
      <p className="muted admin-lead">Données externes chargées automatiquement. Chaque valeur est vérifiée : les lignes incorrectes sont rejetées avec leur motif, le reste est gardé.</p>
      <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={uploadFile} />
      <input ref={sensorFileRef} type="file" accept=".json,.csv,application/json,text/csv" hidden onChange={uploadSensorFile} />
      <div className="import-sources">
        <section className="block" aria-labelledby="source-weather">
          <h2 id="source-weather">Météo</h2>
          <p className="muted">Prévisions à 7 jours de chaque verger, chargées depuis Open-Meteo toutes les 6 heures. Sans internet : un fichier JSON au même format que les prévisions enregistrées.</p>
          <div className="import-actions">
            <button className="button small" type="button" aria-disabled={run.busy || weatherGoing} onClick={() => !run.busy && !weatherGoing && startWeather()}>Lancer l’import météo</button>
            <button className="button-quiet" type="button" aria-disabled={run.busy} onClick={() => !run.busy && fileRef.current.click()}>Importer un fichier</button>
          </div>
        </section>
        <section className="block" aria-labelledby="source-sensors">
          <h2 id="source-sensors">Capteurs de maturité</h2>
          <p className="muted">
            Fichiers JSON ou CSV déposés dans le dossier <code>imports/inbox/maturity</code> du serveur, lus toutes les 15 minutes.
            Colonnes : sensorId, orchardId, measuredAt, maturityLevel (GREEN, VERAISON, OPTIMAL ou OVERRIPE).
            La mesure la plus récente, capteur ou agriculteur, donne la maturité du verger.
          </p>
          <div className="import-actions">
            <button className="button small" type="button" aria-disabled={run.busy || sensorsGoing} onClick={() => !run.busy && !sensorsGoing && readInbox()}>Lire le dossier maintenant</button>
            <button className="button-quiet" type="button" aria-disabled={run.busy} onClick={() => !run.busy && sensorFileRef.current.click()}>Importer un fichier</button>
            <button className="button-quiet" type="button" aria-disabled={run.busy} onClick={() => !run.busy && template()}>Télécharger un modèle</button>
          </div>
        </section>
      </div>
      <div role="status">{notice && <p className="page-notice">{notice}</p>}</div>
      {(run.error || fileError) && <p className="urgent" role="alert">{run.error || fileError}</p>}
      {imports.error && <LoadError load={imports} />}
      {!imports.error && !imports.data && <Skeleton label="Chargement des imports" />}
      {imports.data?.length === 0 && <div className="empty"><p>Aucun import pour l’instant. Les premiers ont lieu une minute après le démarrage du serveur.</p></div>}
      {imports.data?.length > 0 && (
        <SortableTable columns={COLUMNS} numeric={[]} filters={{}} onSort={() => {}}>
          {imports.data.map((item) => (
            <tr key={item.id}>
              <td>{DATA_TYPES[item.dataType] ?? item.dataType}</td>
              <td>{item.source}</td>
              <td>{triggeredLabel(item)}</td>
              <td>{item.startedAt ? when(item.startedAt) : ''}</td>
              <td>{durationText(item)}</td>
              <td className="numeric">{isActive(item) ? '' : formatNumber(item.importedCount)}</td>
              <td className="numeric">{isActive(item) ? '' : formatNumber(item.rejectedCount)}</td>
              <td><span className={`tour-status ${IMPORT_CHIP[item.status]}`}>{IMPORT_STATUSES[item.status] ?? item.status}</span></td>
              <td className="row-actions">
                {(item.errorMessage || item.rejectedCount > 0) && (
                  <button className="button-quiet" type="button" aria-expanded={openId === item.id} onClick={() => setOpenId(openId === item.id ? null : item.id)}>
                    {openId === item.id ? 'Masquer' : 'Détails'}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </SortableTable>
      )}
      {opened && (opened.errorMessage || opened.rejectedCount > 0) && (
        <section className="block import-details" aria-labelledby="import-details">
          <div className="block-head"><h2 id="import-details">Import du {when(opened.startedAt)}</h2></div>
          {opened.errorMessage && <p className="urgent">{opened.errorMessage}</p>}
          {opened.rejections.length > 0 && (
            <table className="import-rejections">
              <thead><tr><th scope="col">Ligne</th><th scope="col">Motif du rejet</th></tr></thead>
              <tbody>{opened.rejections.map((rejection, index) => <tr key={index}><td>{rejection.item}</td><td>{rejection.reason}</td></tr>)}</tbody>
            </table>
          )}
          {opened.rejectedCount > opened.rejections.length && (
            <p className="muted">Seuls les {opened.rejections.length} premiers rejets sont gardés, sur {formatNumber(opened.rejectedCount)}.</p>
          )}
        </section>
      )}
    </main>
  )
}
