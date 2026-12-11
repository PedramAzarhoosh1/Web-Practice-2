import { describe, expect, it } from 'vitest'
import { createInitialState, createRegularCard } from './create'
import type { AppState, BoxNumber, IntervalUnit, ReviewProgress } from './models'
import { dueCards, isDue, scheduleReview, setIntervalUnit } from './scheduling'

interface Transition {
  start: BoxNumber
  outcome: 'correct' | 'incorrect'
  destination: BoxNumber
  interval: number
}

// Expected behavior from the README contract, independent of production maps.
const transitions: readonly Transition[] = [
  { start: 1, outcome: 'correct', destination: 2, interval: 2 },
  { start: 1, outcome: 'incorrect', destination: 1, interval: 1 },
  { start: 2, outcome: 'correct', destination: 3, interval: 4 },
  { start: 2, outcome: 'incorrect', destination: 1, interval: 1 },
  { start: 3, outcome: 'correct', destination: 4, interval: 8 },
  { start: 3, outcome: 'incorrect', destination: 1, interval: 1 },
  { start: 4, outcome: 'correct', destination: 5, interval: 16 },
  { start: 4, outcome: 'incorrect', destination: 1, interval: 1 },
  { start: 5, outcome: 'correct', destination: 5, interval: 16 },
  { start: 5, outcome: 'incorrect', destination: 1, interval: 1 },
]
const units: readonly { unit: IntervalUnit; milliseconds: number }[] = [
  { unit: 'days', milliseconds: 86_400_000 },
  { unit: 'minutes', milliseconds: 60_000 },
]
const boxes: readonly BoxNumber[] = [1, 2, 3, 4, 5]
const now = 1_800_000_000_000

describe.each(units)('$unit scheduling', ({ unit, milliseconds }) => {
  it.each(transitions)('box $start + $outcome → box $destination after $interval units', row => {
    const result = scheduleReview({ box: row.start, nextReviewAt: now - 100_000 }, row.outcome, unit, now)
    expect(result).toEqual({ box: row.destination, nextReviewAt: now + row.interval * milliseconds })
  })

  it.each(boxes)('treats a timeout from box %i as incorrect', box => {
    expect(scheduleReview({ box, nextReviewAt: now }, 'timeout', unit, now))
      .toEqual({ box: 1, nextReviewAt: now + milliseconds })
  })
})

describe('scheduling invariants', () => {
  it('schedules from the answer time, even when the previous due time is long overdue', () => {
    expect(scheduleReview({ box: 2, nextReviewAt: now - 100 * 86_400_000 }, 'correct', 'days', now))
      .toEqual({ box: 3, nextReviewAt: now + 4 * 86_400_000 })
  })

  it('does not mutate the input progress', () => {
    const progress: ReviewProgress = Object.freeze({ box: 3, nextReviewAt: now })
    expect(scheduleReview(progress, 'incorrect', 'minutes', now))
      .toEqual({ box: 1, nextReviewAt: now + 60_000 })
    expect(progress).toEqual({ box: 3, nextReviewAt: now })
  })

  it('keeps content and cloze identity when the returned progress is applied to a card', () => {
    const card = {
      ...createRegularCard({ id: 'card', deckId: 'deck', question: 'Q', answer: 'A' }, now),
      kind: 'cloze', noteId: 'note', blankId: 'blank',
    }
    const reviewed = { ...card, ...scheduleReview(card, 'correct', 'minutes', now) }
    expect(reviewed).toEqual({ ...card, box: 2, nextReviewAt: now + 120_000 })
    expect(card.box).toBe(1)
  })

  it('becomes due exactly at the newly scheduled time, not one millisecond earlier', () => {
    const progress = scheduleReview({ box: 1, nextReviewAt: now }, 'correct', 'minutes', now)
    expect(isDue(progress, now + 119_999)).toBe(false)
    expect(isDue(progress, now + 120_000)).toBe(true)
    expect(isDue(progress, now + 120_001)).toBe(true)
  })
})

describe('due card selection', () => {
  it('includes exact-boundary cards, selects only the deck and sorts oldest first without mutating input', () => {
    const make = (id: string, deckId: string, due: number) => createRegularCard({ id, deckId, question: id, answer: 'A' }, due)
    const cards = [make('boundary', 'deck', now), make('future', 'deck', now + 1),
      make('old', 'deck', now - 2), make('foreign', 'other', now - 3), make('older', 'deck', now - 10)]
    expect(dueCards(cards, 'deck', now).map(card => card.id)).toEqual(['older', 'old', 'boundary'])
    expect(cards.map(card => card.id)).toEqual(['boundary', 'future', 'old', 'foreign', 'older'])
  })

  it('returns an empty queue for an empty deck or a deck with no due cards', () => {
    expect(dueCards([], 'deck', now)).toEqual([])
    const future = createRegularCard({ id: 'card', deckId: 'deck', question: 'Q', answer: 'A' }, now + 1)
    expect(dueCards([future], 'deck', now)).toEqual([])
  })
})

describe('interval setting changes', () => {
  it('changes only the interval setting, keeping existing card times and session snapshot intact', () => {
    const state: AppState = {
      ...createInitialState(), decks: [{ id: 'deck', name: 'Science' }],
      cards: [createRegularCard({ id: 'card', deckId: 'deck', question: 'Q', answer: 'A' }, now)],
      settings: { intervalUnit: 'days', studyMode: 'timed' },
      session: {
        id: 'session', deckId: 'deck', mode: 'timed', intervalUnit: 'days', startedAt: now,
        status: 'active', phase: 'question', currentCardId: 'card', remainingCardIds: [], answers: [],
      },
    }
    const updated = setIntervalUnit(state, 'minutes')
    expect(updated.settings).toEqual({ intervalUnit: 'minutes', studyMode: 'timed' })
    expect(updated.cards).toBe(state.cards)
    expect(updated.session).toBe(state.session)
    expect(state.settings.intervalUnit).toBe('days')
    expect(setIntervalUnit(updated, 'days').settings.intervalUnit).toBe('days')
  })
})
