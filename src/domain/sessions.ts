import type { ChangeResult } from './management'
import type {
  ActiveStudySession, AppState, CompletedStudySession, Flashcard,
  ReviewRecord, StudySession, Timestamp,
} from './models'
import { dueCards, scheduleReview } from './scheduling'

function failure(error: string): ChangeResult {
  return { ok: false, error }
}

/** Used only when a deck has no due cards; empty decks return null. */
export function nextReviewTime(cards: readonly Flashcard[], deckId: string): Timestamp | null {
  let earliest: Timestamp | null = null
  for (const card of cards) {
    if (card.deckId === deckId && (earliest === null || card.nextReviewAt < earliest)) earliest = card.nextReviewAt
  }
  return earliest
}

export function startStudySession(state: AppState, deckId: string, id: string, now: Timestamp): ChangeResult {
  if (state.session?.status === 'active') return failure('Finish or resume your current session before starting another.')
  if (!state.decks.some(deck => deck.id === deckId)) return failure('Deck not found.')
  const [first, ...remaining] = dueCards(state.cards, deckId, now)
  if (!first) return failure('No cards are due for this deck.')
  return {
    ok: true,
    state: {
      ...state,
      session: {
        id, deckId, mode: 'normal', intervalUnit: state.settings.intervalUnit, startedAt: now,
        status: 'active', phase: 'question', currentCardId: first.id,
        remainingCardIds: remaining.map(card => card.id), answers: [],
      },
    },
  }
}

export function revealAnswer(state: AppState, sessionId: string, cardId: string): ChangeResult {
  const session = state.session
  if (session?.status !== 'active' || session.id !== sessionId || session.currentCardId !== cardId) {
    return failure('This card is no longer the current study card.')
  }
  if (session.phase !== 'question') return failure('The answer is already revealed.')
  return { ok: true, state: { ...state, session: { ...session, phase: 'answer' } } }
}

function completedSession(
  session: ActiveStudySession,
  answers: readonly ReviewRecord[],
  now: Timestamp,
  finishReason: CompletedStudySession['finishReason'],
): CompletedStudySession {
  return {
    id: session.id, deckId: session.deckId, mode: session.mode, intervalUnit: session.intervalUnit,
    startedAt: session.startedAt, answers, status: 'completed', finishReason,
    finishedAt: Math.max(now, answers.at(-1)?.answeredAt ?? session.startedAt),
  }
}

export function gradeStudyCard(
  state: AppState, sessionId: string, cardId: string,
  outcome: 'correct' | 'incorrect', now: Timestamp,
): ChangeResult {
  const session = state.session
  if (session?.status !== 'active' || session.id !== sessionId || session.currentCardId !== cardId) {
    return failure('This card is no longer the current study card.')
  }
  if (session.mode !== 'normal') return failure('Timed study will be available in the next milestone.')
  if (session.phase !== 'answer') return failure('Reveal the answer before grading this card.')
  if (session.answers.some(answer => answer.cardId === cardId)) return failure('This card has already been graded.')
  const card = state.cards.find(item => item.id === cardId && item.deckId === session.deckId)
  if (!card) return failure('Study card not found.')
  // Keep persisted timestamps monotonic if the system clock moves backwards.
  const answeredAt = Math.max(now, session.answers.at(-1)?.answeredAt ?? session.startedAt)
  const after = scheduleReview(card, outcome, session.intervalUnit, answeredAt)
  const answers: readonly ReviewRecord[] = [...session.answers, {
    cardId, outcome, answeredAt, before: { box: card.box, nextReviewAt: card.nextReviewAt }, after,
  }]
  const [nextId, ...remainingCardIds] = session.remainingCardIds
  const nextSession: StudySession = nextId === undefined
    ? completedSession(session, answers, answeredAt, 'completed')
    : { ...session, phase: 'question', currentCardId: nextId, remainingCardIds, answers }
  return { ok: true, state: { ...state, cards: state.cards.map(item => item.id === cardId ? { ...item, ...after } : item), session: nextSession } }
}

export function endStudySession(state: AppState, sessionId: string, now: Timestamp): ChangeResult {
  const session = state.session
  if (session?.status !== 'active' || session.id !== sessionId) return failure('There is no matching unfinished session.')
  return { ok: true, state: { ...state, session: completedSession(session, session.answers, now, 'ended-early') } }
}

export function sessionSummary(session: CompletedStudySession) {
  const correct = session.answers.filter(answer => answer.outcome === 'correct').length
  const total = session.answers.length
  return {
    total, correct, incorrect: total - correct,
    successRate: total === 0 ? 0 : Math.round(correct / total * 1000) / 10,
    durationMs: Math.max(0, session.finishedAt - session.startedAt),
    changedBoxes: session.answers.filter(answer => answer.before.box !== answer.after.box).length,
    timeouts: session.answers.filter(answer => answer.outcome === 'timeout').length,
  }
}
