import type { AppState, BoxNumber, Flashcard, IntervalUnit, ReviewOutcome, ReviewProgress, Timestamp } from './models'

export const BOX_INTERVALS: Readonly<Record<BoxNumber, number>> = {
  1: 1,
  2: 2,
  3: 4,
  4: 8,
  5: 16,
}

const correctDestination: Readonly<Record<BoxNumber, BoxNumber>> = {
  1: 2,
  2: 3,
  3: 4,
  4: 5,
  5: 5,
}

const millisecondsPerUnit: Readonly<Record<IntervalUnit, number>> = {
  days: 86_400_000,
  minutes: 60_000,
}

/** Use the destination box and answer time; never mutate the original card. */
export function scheduleReview(
  progress: ReviewProgress,
  outcome: ReviewOutcome,
  unit: IntervalUnit,
  now: Timestamp,
): ReviewProgress {
  const box = outcome === 'correct' ? correctDestination[progress.box] : 1
  return {
    box,
    nextReviewAt: now + BOX_INTERVALS[box] * millisecondsPerUnit[unit],
  }
}

export function isDue(card: Pick<ReviewProgress, 'nextReviewAt'>, now: Timestamp): boolean {
  return card.nextReviewAt <= now
}

/** filter creates a new array before sorting, preserving source card order. */
export function dueCards(cards: readonly Flashcard[], deckId: string, now: Timestamp): Flashcard[] {
  return cards.filter(card => card.deckId === deckId && isDue(card, now))
    .sort((first, second) => first.nextReviewAt - second.nextReviewAt)
}

/** Existing due times and in-progress session settings are deliberately retained. */
export function setIntervalUnit(state: AppState, intervalUnit: IntervalUnit): AppState {
  return { ...state, settings: { ...state.settings, intervalUnit } }
}
