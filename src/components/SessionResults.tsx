import type { CompletedStudySession } from '../domain/models'
import { sessionSummary } from '../domain/sessions'

interface Props {
  session: CompletedStudySession
  deckName: string
  due: number
  nextReview: number | null
  onStart: () => void
  onBack: () => void
}

function elapsedText(seconds: number) {
  const days = Math.floor(seconds / 86_400)
  const hours = Math.floor(seconds / 3_600) % 24
  const minutes = Math.floor(seconds / 60) % 60
  return [days && `${days}d`, (days || hours) && `${hours}h`, `${minutes}m`, `${seconds % 60}s`].filter(Boolean).join(' ')
}

export default function SessionResults({ session, deckName, due, nextReview, onStart, onBack }: Props) {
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
        <div><dt>Elapsed time</dt><dd>{elapsedText(seconds)}</dd></div>
        <div><dt>Cards that changed box</dt><dd>{summary.changedBoxes}</dd></div>
        {session.mode === 'timed' && <div><dt>Timed out</dt><dd>{summary.timeouts}</dd></div>}
      </dl>
      {session.finishReason === 'ended-early' && <p className="muted">Unanswered cards have kept their original box and review date.</p>}
      <p className="muted">{due > 0
        ? `${due} ${due === 1 ? 'card is' : 'cards are'} due now.`
        : nextReview === null ? 'Add cards to this deck to start another session.' : `No cards due. Next review: ${new Date(nextReview).toLocaleString()}`}</p>
      <div className="actions">
        {due > 0 && <button onClick={onStart}>Start another study</button>}
        <button className={due > 0 ? 'secondary' : undefined} onClick={onBack}>Back to deck</button>
      </div>
    </section>
  )
}
