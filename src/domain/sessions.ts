import type { ChangeResult } from './management'
import type {
  ActiveStudySession, AppState, CompletedStudySession, Flashcard,
  ReviewOutcome, ReviewRecord, StudySession, Timestamp,
} from './models'
import type { CardDeadline } from './timing'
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
        id, deckId, mode: state.settings.studyMode, intervalUnit: state.settings.intervalUnit, startedAt: now,
        status: 'active', phase: 'question', currentCardId: first.id,
        remainingCardIds: remaining.map(card => card.id), answers: [],
      },
    },
  }
}

export function revealAnswer(state: AppState, sessionId: string, cardId: string, now?: Timestamp, timer?: CardDeadline): ChangeResult {
  const session = state.session
  if (session?.status !== 'active' || session.id !== sessionId || session.currentCardId !== cardId) {
    return failure('This card is no longer the current study card.')
  }
  if (session.mode === 'timed') {
    if (now === undefined || !timer || timer.sessionId !== sessionId || timer.cardId !== cardId) return failure('The current card timer is unavailable.')
    if (now >= timer.expiresAt) return gradeStudyCard(state, sessionId, cardId, 'timeout', now, timer)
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
  outcome: ReviewOutcome, now: Timestamp, timer?: CardDeadline,
): ChangeResult {
  const session = state.session
  if (session?.status !== 'active' || session.id !== sessionId || session.currentCardId !== cardId) {
    return failure('This card is no longer the current study card.')
  }
  let recordedOutcome = outcome
  if (session.mode === 'timed') {
    if (!timer || timer.sessionId !== sessionId || timer.cardId !== cardId) return failure('The current card timer is unavailable.')
    if (now >= timer.expiresAt) recordedOutcome = 'timeout'
    else if (outcome === 'timeout') return failure('This card has not timed out yet.')
  } else if (outcome === 'timeout') return failure('Normal sessions do not have timeouts.')
  if (recordedOutcome !== 'timeout' && session.phase !== 'answer') return failure('Reveal the answer before grading this card.')
  if (session.answers.some(answer => answer.cardId === cardId)) return failure('This card has already been graded.')
  const card = state.cards.find(item => item.id === cardId && item.deckId === session.deckId)
  if (!card) return failure('Study card not found.')
  // Keep persisted timestamps monotonic if the system clock moves backwards.
  const answeredAt = Math.max(now, session.answers.at(-1)?.answeredAt ?? session.startedAt)
  const after = scheduleReview(card, recordedOutcome, session.intervalUnit, answeredAt)
  return applyReview(state, session, {
    cardId, outcome: recordedOutcome, answeredAt, before: { box: card.box, nextReviewAt: card.nextReviewAt }, after,
  })
}

function applyReview(state: AppState, session: ActiveStudySession, review: ReviewRecord): ChangeResult {
  const answers = [...session.answers, review]
  const [nextId, ...remainingCardIds] = session.remainingCardIds
  const nextSession: StudySession = nextId === undefined
    ? completedSession(session, answers, review.answeredAt, 'completed')
    : { ...session, phase: 'question', currentCardId: nextId, remainingCardIds, answers }
  return { ok: true, state: {
    ...state,
    cards: state.cards.map(card => card.id === review.cardId ? { ...card, ...review.after } : card),
    session: nextSession,
  } }
}

export function undoStudyGrade(state: AppState, sessionId: string, review: ReviewRecord): ChangeResult {
  const session = state.session
  if (session?.status !== 'active' || session.id !== sessionId || session.mode !== 'normal' ||
    session.answers.at(-1) !== review) return failure('There is no matching grade to undo.')
  return { ok: true, state: {
    ...state,
    cards: state.cards.map(card => card.id === review.cardId ? { ...card, ...review.before } : card),
    session: {
      ...session, phase: 'answer', answers: session.answers.slice(0, -1), currentCardId: review.cardId,
      remainingCardIds: [session.currentCardId, ...session.remainingCardIds],
    },
  } }
}

export function redoStudyGrade(state: AppState, sessionId: string, review: ReviewRecord): ChangeResult {
  const session = state.session
  const card = state.cards.find(item => item.id === review.cardId)
  if (session?.status !== 'active' || session.id !== sessionId || session.mode !== 'normal' ||
    session.phase !== 'answer' || session.currentCardId !== review.cardId || review.outcome === 'timeout' ||
    !card || card.box !== review.before.box || card.nextReviewAt !== review.before.nextReviewAt ||
    session.answers.some(answer => answer.cardId === review.cardId) ||
    review.answeredAt < (session.answers.at(-1)?.answeredAt ?? session.startedAt)) {
    return failure('There is no matching grade to redo.')
  }
  return applyReview(state, session, review)
}

export function endStudySession(state: AppState, sessionId: string, now: Timestamp, timer?: CardDeadline): ChangeResult {
  const session = state.session
  if (session?.status !== 'active' || session.id !== sessionId) return failure('There is no matching unfinished session.')
  if (session.mode === 'timed' && (!timer || timer.sessionId !== sessionId || timer.cardId !== session.currentCardId)) return failure('The current card timer is unavailable.')
  if (session.mode === 'timed' && timer?.sessionId === sessionId && timer.cardId === session.currentCardId && now >= timer.expiresAt) {
    const expired = gradeStudyCard(state, sessionId, session.currentCardId, 'timeout', now, timer)
    if (!expired.ok || expired.state.session?.status !== 'active') return expired
    return { ok: true, state: { ...expired.state, session: completedSession(expired.state.session, expired.state.session.answers, now, 'ended-early') } }
  }
  return { ok: true, state: { ...state, session: completedSession(session, session.answers, now, 'ended-early') } }
}

export function reviewCounts(answers: readonly ReviewRecord[]) {
  const correct = answers.filter(answer => answer.outcome === 'correct').length
  return { correct, incorrect: answers.length - correct }
}

export function sessionSummary(session: CompletedStudySession) {
  const { correct, incorrect } = reviewCounts(session.answers)
  const total = session.answers.length
  return {
    total, correct, incorrect,
    successRate: total === 0 ? 0 : Math.round(correct / total * 1000) / 10,
    durationMs: Math.max(0, session.finishedAt - session.startedAt),
    changedBoxes: session.answers.filter(answer => answer.before.box !== answer.after.box).length,
    timeouts: session.answers.filter(answer => answer.outcome === 'timeout').length,
  }
}
