import { useEffect, useRef } from 'react'
import type { AppState } from '../domain/models'
import { deckCounts } from '../domain/management'
import { nextReviewTime, reviewCounts } from '../domain/sessions'
import SessionResults from './SessionResults'

interface Props {
  state: AppState
  now: number
  historyAction: 'undo' | 'redo' | null
  onHistory: () => void
  onStart: (deckId: string) => void
  error: string | null
  remainingSeconds: number | null
  onReveal: (sessionId: string, cardId: string) => void
  onGrade: (sessionId: string, cardId: string, outcome: 'correct' | 'incorrect') => void
  onEnd: (sessionId: string) => void
  onBack: (deckId: string | null) => void
}

export default function StudyPage({ state, now, historyAction, onHistory, onStart, error, remainingSeconds, onReveal, onGrade, onEnd, onBack }: Props) {
  const session = state.session
  const questionHeading = useRef<HTMLHeadingElement>(null)
  const currentId = session?.status === 'active' ? session.currentCardId : null
  useEffect(() => { questionHeading.current?.focus() }, [currentId])

  if (!session) {
    return <section className="study-page" aria-labelledby="study-title">
      <h1 id="study-title">Study</h1>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="empty-state"><h2>Choose what to practice</h2><p>Open a deck and select Start study to review its due cards.</p></div>
      <button onClick={() => onBack(null)}>Choose a deck</button>
    </section>
  }

  const deckName = state.decks.find(deck => deck.id === session.deckId)?.name ?? 'Your deck'
  if (session.status === 'completed') {
    const due = deckCounts(state, session.deckId, now).due
    return <>
      {error && <p role="alert" className="error">{error}</p>}
      <SessionResults session={session} deckName={deckName} due={due}
        nextReview={due ? null : nextReviewTime(state.cards, session.deckId)}
        onStart={() => onStart(session.deckId)} onBack={() => onBack(session.deckId)} />
    </>
  }
  const card = state.cards.find(item => item.id === session.currentCardId)
  if (!card) {
    return <section className="study-page"><p role="alert" className="error">This study card is unavailable.</p><button onClick={() => onEnd(session.id)}>End session</button></section>
  }
  const { correct, incorrect } = reviewCounts(session.answers)
  const total = session.answers.length + 1 + session.remainingCardIds.length
  return (
    <section className="study-page" aria-labelledby="study-title">
      <div className="section-heading">
        <div><p className="eyebrow" dir="auto">{deckName}</p><h1 id="study-title">Study session</h1></div>
        <button className="secondary" onClick={() => {
          if (window.confirm('End this session now? Unanswered cards will keep their progress.')) onEnd(session.id)
        }}>End session</button>
      </div>
      <p className="muted" aria-live="polite">Card {session.answers.length + 1} of {total} · Box {card.box} · {correct} correct · {incorrect} incorrect</p>
      <progress className="study-progress" value={session.answers.length} max={total} aria-label="Cards reviewed" />
      {remainingSeconds !== null && <p className={`countdown ${remainingSeconds <= 5 ? 'countdown-warning' : ''}`} role="timer" aria-label="Time remaining">
        {remainingSeconds}s remaining{remainingSeconds <= 5 ? ' — time is almost up' : ''}
      </p>}
      {error && <p role="alert" className="error">{error}</p>}
      <article className="panel study-card">
        <p className="eyebrow">Question</p>
        <h2 className="study-question" dir="auto" ref={questionHeading} tabIndex={-1}>{card.question}</h2>
        {session.phase === 'question' ? (
          <button onClick={() => onReveal(session.id, card.id)}>Reveal answer</button>
        ) : (
          <div className="revealed-answer">
            <p className="answer-label">Answer</p><p className="card-answer" dir="auto">{card.answer}</p>
            <div className="actions grade-actions">
              <button onClick={() => onGrade(session.id, card.id, 'correct')}>I knew it</button>
              <button className="secondary" onClick={() => onGrade(session.id, card.id, 'incorrect')}>I didn’t know it</button>
            </div>
          </div>
        )}
      </article>
      {historyAction && <div className="actions">
        <button className="secondary" onClick={onHistory}>{historyAction === 'undo' ? 'Undo grade' : 'Redo grade'}</button>
      </div>}
      <p className="muted">{session.mode === 'timed' ? 'The clock keeps running when you leave this page or switch tabs. Reloading starts a fresh timer for the current card.' : 'You can leave this page and resume later.'} New cards will wait for your next session.</p>
    </section>
  )
}
