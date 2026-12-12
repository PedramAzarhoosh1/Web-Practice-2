import { useId } from 'react'
import type { BoxNumber, IntervalUnit, StudyMode } from '../domain/models'
import { BOX_INTERVALS } from '../domain/scheduling'

interface Props {
  intervalUnit: IntervalUnit
  onIntervalUnitChange: (unit: IntervalUnit) => void
  studyMode: StudyMode
  onStudyModeChange: (mode: StudyMode) => void
}

const boxes: readonly BoxNumber[] = [1, 2, 3, 4, 5]

export default function SettingsPage({ intervalUnit, onIntervalUnitChange, studyMode, onStudyModeChange }: Props) {
  const name = useId()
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
    </section>
  )
}
