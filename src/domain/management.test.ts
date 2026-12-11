import { describe, expect, it } from 'vitest'
import { createInitialState, createRegularCard } from './create'
import { addCard, addDeck, deckCounts, editCard, removeCard, removeDeck, renameDeck } from './management'
import type { ChangeResult } from './management'
import type { AppState } from './models'

const now = 1_800_000_000_000
const content = { question: ' Question? ', answer: ' Answer. ' }

function changed(result: ChangeResult): AppState {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

function fixture(): AppState {
  return {
    ...createInitialState(),
    decks: [{ id: 'a', name: 'Biology' }, { id: 'b', name: 'Math' }],
    cards: [
      { ...createRegularCard({ id: 'a1', deckId: 'a', question: 'Q1', answer: 'A1' }, now - 1), box: 4 },
      createRegularCard({ id: 'a2', deckId: 'a', question: 'Q2', answer: 'A2' }, now),
      createRegularCard({ id: 'a3', deckId: 'a', question: 'Q3', answer: 'A3' }, now + 1),
      createRegularCard({ id: 'b1', deckId: 'b', question: 'Q4', answer: 'A4' }, now),
    ],
    clozeNotes: [{ id: 'note-a', deckId: 'a', text: '[[Cell]]', blanks: [{ id: 'blank-a', answer: 'Cell' }] }],
    session: {
      id: 'session-a', deckId: 'a', mode: 'normal', intervalUnit: 'days', startedAt: now,
      status: 'active', phase: 'question', currentCardId: 'a1', remainingCardIds: ['a2'], answers: [],
    },
  }
}

describe('deck management', () => {
  it('creates a trimmed name without changing the original state', () => {
    const state = createInitialState()
    const result = changed(addDeck(state, 'a', ' Biology '))
    expect(result.decks).toEqual([{ id: 'a', name: 'Biology' }])
    expect(state.decks).toEqual([])
  })

  it.each(['', '   ', '\n\t'])('rejects blank deck names: %j', name => {
    expect(addDeck(fixture(), 'c', name).ok).toBe(false)
  })

  it('rejects trimmed case-insensitive duplicates on creation and rename', () => {
    expect(addDeck(fixture(), 'c', ' biology ').ok).toBe(false)
    expect(renameDeck(fixture(), 'b', ' BIOLOGY ').ok).toBe(false)
  })

  it('allows keeping your own name and renames without changing cards', () => {
    const state = fixture()
    expect(renameDeck(state, 'a', ' Biology ').ok).toBe(true)
    const result = changed(renameDeck(state, 'a', ' Science '))
    expect(result.decks).toContainEqual({ id: 'a', name: 'Science' })
    expect(result.cards).toBe(state.cards)
    expect(state.decks).toContainEqual({ id: 'a', name: 'Biology' })
  })

  it('rejects duplicate IDs, missing decks and invalid rename names', () => {
    expect(addDeck(fixture(), 'a', 'History').ok).toBe(false)
    expect(renameDeck(fixture(), 'missing', 'Science').ok).toBe(false)
    expect(renameDeck(fixture(), 'a', '  ').ok).toBe(false)
    expect(removeDeck(fixture(), 'missing').ok).toBe(false)
  })

  it('deletes only the target deck, its cards, its notes and its unfinished session', () => {
    const state = fixture()
    const result = changed(removeDeck(state, 'a'))
    expect(result.decks).toEqual([{ id: 'b', name: 'Math' }])
    expect(result.cards.map(card => card.id)).toEqual(['b1'])
    expect(result.clozeNotes).toEqual([])
    expect(result.session).toBeNull()
    expect(state.cards).toHaveLength(4)
    expect(state.session?.id).toBe('session-a')
  })

  it('preserves a session belonging to another deck', () => {
    const state = fixture()
    expect(changed(removeDeck(state, 'b')).session).toBe(state.session)
  })

  it('counts due cards inclusively at the exact boundary, only within the deck', () => {
    expect(deckCounts(fixture(), 'a', now)).toEqual({ total: 3, due: 2 })
    expect(deckCounts(fixture(), 'b', now)).toEqual({ total: 1, due: 1 })
    expect(deckCounts(createInitialState(), 'none', now)).toEqual({ total: 0, due: 0 })
  })
})

describe('flashcard management', () => {
  it('creates trimmed content in box 1 and makes the card immediately due', () => {
    const result = changed(addCard(fixture(), 'new', 'a', content, now))
    expect(result.cards.find(card => card.id === 'new')).toEqual({
      id: 'new', deckId: 'a', kind: 'regular', question: 'Question?', answer: 'Answer.', box: 1, nextReviewAt: now,
    })
  })

  it.each([
    { question: '', answer: 'A' },
    { question: '  ', answer: 'A' },
    { question: 'Q', answer: '' },
    { question: 'Q', answer: '\n\t' },
  ])('rejects blank content on both creation and edit: %j', invalid => {
    expect(addCard(fixture(), 'new', 'a', invalid, now).ok).toBe(false)
    expect(editCard(fixture(), 'a1', invalid).ok).toBe(false)
  })

  it('rejects missing parent decks and duplicate card IDs', () => {
    expect(addCard(fixture(), 'new', 'missing', content, now).ok).toBe(false)
    expect(addCard(fixture(), 'a1', 'a', content, now).ok).toBe(false)
  })

  it('edits content while preserving identity, box and review time', () => {
    const state = fixture()
    const result = changed(editCard(state, 'a1', content))
    expect(result.cards.find(card => card.id === 'a1')).toEqual({
      id: 'a1', deckId: 'a', kind: 'regular', question: 'Question?', answer: 'Answer.', box: 4, nextReviewAt: now - 1,
    })
    expect(state.cards.find(card => card.id === 'a1')?.question).toBe('Q1')
    expect(result.cards.find(card => card.id === 'b1')).toBe(state.cards.find(card => card.id === 'b1'))
  })

  it('removes only the requested card and clears a session that references it', () => {
    const result = changed(removeCard(fixture(), 'a1'))
    expect(result.cards.map(card => card.id)).toEqual(['a2', 'a3', 'b1'])
    expect(result.decks).toHaveLength(2)
    expect(result.session).toBeNull()
  })

  it('keeps an unrelated session when deleting another card', () => {
    const state = fixture()
    expect(changed(removeCard(state, 'b1')).session).toBe(state.session)
  })

  it('rejects edits and deletion of missing cards', () => {
    expect(editCard(fixture(), 'missing', content).ok).toBe(false)
    expect(removeCard(fixture(), 'missing').ok).toBe(false)
  })
})
