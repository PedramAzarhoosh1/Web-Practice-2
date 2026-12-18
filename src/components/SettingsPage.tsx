import { useId, useRef, useState } from 'react'
import type { AppState, BoxNumber, IntervalUnit, StudyMode } from '../domain/models'
import { BOX_INTERVALS } from '../domain/scheduling'
import { exportWorkspace, parseWorkspace } from '../domain/transfer'

interface Props {
  intervalUnit: IntervalUnit
  onIntervalUnitChange: (unit: IntervalUnit) => void
  studyMode: StudyMode
  onStudyModeChange: (mode: StudyMode) => void
  state: AppState
  onImport: (state: AppState) => void
}

const boxes: readonly BoxNumber[] = [1, 2, 3, 4, 5]

export default function SettingsPage({ intervalUnit, onIntervalUnitChange, studyMode, onStudyModeChange, state, onImport }: Props) {
  const name = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const [transferError, setTransferError] = useState<string | null>(null)
  const [transferMessage, setTransferMessage] = useState<string | null>(null)
  function download() {
    const url = URL.createObjectURL(new Blob([exportWorkspace(state)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'leitner-workspace.json'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  async function importFile(file: File) {
    setTransferError(null)
    setTransferMessage(null)
    try {
      const result = parseWorkspace(await file.text())
      if (!result.ok) { setTransferError(result.error); return }
      if (!window.confirm(`Replace your current workspace with ${result.state.decks.length} decks and ${result.state.cards.length} cards from this file? This cannot be undone without an export backup.`)) return
      onImport(result.state)
      setTransferMessage('Workspace imported successfully.')
    } catch { setTransferError('The file could not be read.') }
    finally { if (fileInput.current) fileInput.current.value = '' }
  }
  return (
    <section aria-labelledby="settings-title">
      <div className="section-heading">
        <div><p className="eyebrow">Make practice yours</p><h1 id="settings-title">Settings</h1></div>
      </div>
      <div className="panel settings-panel">
        <fieldset className="interval-options">
          <legend>Study mode</legend>
          <label className="settings-option"><input type="radio" name={`${name}-mode`} checked={studyMode === 'normal'} onChange={() => onStudyModeChange('normal')} /><span>Normal — no time limit</span></label>
          <label className="settings-option"><input type="radio" name={`${name}-mode`} checked={studyMode === 'timed'} onChange={() => onStudyModeChange('timed')} /><span>Timed — 15 seconds per card</span></label>
        </fieldset>
        <p className="muted">Applies to your next session. In timed mode, the clock keeps running while you reveal and grade the answer, even when you leave the study page.</p>
        <fieldset className="interval-options" aria-describedby={`${name}-help`}>
          <legend>Review intervals</legend>
          <label className="settings-option">
            <input type="radio" name={name} checked={intervalUnit === 'days'} onChange={() => onIntervalUnitChange('days')} />
            <span>Days — standard practice</span>
          </label>
          <label className="settings-option">
            <input type="radio" name={name} checked={intervalUnit === 'minutes'} onChange={() => onIntervalUnitChange('minutes')} />
            <span>Minutes — testing mode</span>
          </label>
        </fieldset>
        <p id={`${name}-help`} className="muted">Applies to future answers. Existing card dates and the schedule of an ongoing session stay the same.</p>
        <table className="interval-table">
          <caption>Time until the next review after reaching a box</caption>
          <thead><tr><th scope="col">Box</th><th scope="col">Review after</th></tr></thead>
          <tbody>{boxes.map(box => (
            <tr key={box}><th scope="row">{box}</th><td>{BOX_INTERVALS[box]} {intervalUnit === 'days'
              ? BOX_INTERVALS[box] === 1 ? 'day' : 'days'
              : BOX_INTERVALS[box] === 1 ? 'minute' : 'minutes'}</td></tr>
          ))}</tbody>
        </table>
        <p className="muted">New cards are ready immediately. Correct answers move up one box, up to box 5; incorrect answers return to box 1.</p>
      </div>
      <div className="panel settings-panel">
        <h2>Backup and restore</h2>
        <p className="muted">Export a JSON backup of decks, cards, progress, settings and the current session. Import replaces the complete workspace after validation and confirmation.</p>
        <div className="actions"><button type="button" onClick={download}>Export JSON</button></div>
        <label className="import-label" htmlFor={`${name}-import`}>Import a Leitner JSON file</label>
        <input ref={fileInput} id={`${name}-import`} type="file" accept=".json,application/json" onChange={event => {
          const file = event.target.files?.[0]
          if (file) void importFile(file)
        }} />
        {transferError && <p className="error" role="alert">{transferError}</p>}
        {transferMessage && <p role="status">{transferMessage}</p>}
      </div>
    </section>
  )
}
