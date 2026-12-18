import { describe, expect, it } from 'vitest'
import { createInitialState, createRegularCard } from './create'
import { exportWorkspace, parseWorkspace } from './transfer'

const state = {
  ...createInitialState(),
  decks: [{ id: 'd', name: 'Science' }],
  cards: [createRegularCard({ id: 'c', deckId: 'd', question: 'Q', answer: 'A' }, 1000)],
}

describe('JSON transfer', () => {
  it('round-trips decks, cards, progress and settings', () => {
    expect(parseWorkspace(exportWorkspace(state))).toEqual({ ok: true, state })
  })
  it.each(['{', '{}', 'null', '[]'])('rejects invalid files: %j', text => {
    expect(parseWorkspace(text).ok).toBe(false)
  })
  it('rejects a card without a box and never changes the current state', () => {
    const invalid = JSON.stringify({ ...state, cards: [{ ...state.cards[0], box: undefined }] })
    expect(parseWorkspace(invalid).ok).toBe(false)
    expect(state.cards[0]?.box).toBe(1)
  })
  it('rejects a broken deck reference', () => {
    expect(parseWorkspace(JSON.stringify({ ...state, decks: [] })).ok).toBe(false)
  })
})
