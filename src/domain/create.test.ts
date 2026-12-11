import { describe, expect, it } from 'vitest'
import { createInitialState, createRegularCard } from './create'

describe('new card scheduling', () => {
  it('starts in box 1 and is due immediately at the supplied time', () => {
    const now = 1_800_000_000_000
    const card = createRegularCard(
      {
        id: 'card-1',
        deckId: 'deck-1',
        question: 'What does HTML stand for?',
        answer: 'HyperText Markup Language',
      },
      now,
    )

    expect(card.box).toBe(1)
    expect(card.nextReviewAt).toBe(now)
    expect(card.nextReviewAt <= now).toBe(true)
  })
})

describe('initial application state', () => {
  it('starts empty in normal day-based mode with no unfinished session', () => {
    const state = createInitialState()

    expect(state.schemaVersion).toBe(1)
    expect(state.decks).toHaveLength(0)
    expect(state.cards).toHaveLength(0)
    expect(state.clozeNotes).toHaveLength(0)
    expect(state.session).toBeNull()
    expect(state.settings).toEqual({ intervalUnit: 'days', studyMode: 'normal' })
  })
})
