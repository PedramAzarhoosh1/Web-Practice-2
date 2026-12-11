import type { CompletedStudySession } from '../domain/models'
import { sessionSummary } from '../domain/sessions'

interface Props {
  session: CompletedStudySession
  deckName: string
  onBack: () => void
}

export default function SessionResults({ session, deckName, onBack }: Props) {
  const summary = sessionSummary(session)
  const seconds = Math.floor(summary.durationMs / 1000)
  return (
    <section className="study-page" aria-labelledby="results-title">
      <p className="eyebrow" dir="auto">{deckName}</p>
      <h1 id="results-title">{session.finishReason === 'completed' ? 'Session complete' : 'Session ended early'}</h1>
      <p className="muted">{summary.total} {summary.total === 1 ? 'card reviewed' : 'cards reviewed'}. Your progress has been recorded.</p>
      <dl className="results-grid">
        <div><dt>Correct</dt><dd>{summary.correct}</dd></div>
        <div><dt>Incorrect</dt><dd>{summary.incorrect}</dd></div>
        <div><dt>Success rate</dt><dd>{summary.successRate}%</dd></div>
        <div><dt>Duration</dt><dd>{Math.floor(seconds / 60)}m {seconds % 60}s</dd></div>
        <div><dt>Cards that changed box</dt><dd>{summary.changedBoxes}</dd></div>
        {session.mode === 'timed' && <div><dt>Timed out</dt><dd>{summary.timeouts}</dd></div>}
      </dl>
      {session.finishReason === 'ended-early' && <p className="muted">Unanswered cards have kept their original box and review date.</p>}
      <button onClick={onBack}>Back to deck</button>
    </section>
  )
}
