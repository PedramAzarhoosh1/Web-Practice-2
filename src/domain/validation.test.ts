import { describe, expect, it } from 'vitest'
import { createInitialState, createRegularCard } from './create'
import type { AppState, Flashcard, StudySession } from './models'
import { isAppState } from './validation'

const now = 1_800_000_000_000
const card = createRegularCard({ id: 'card', deckId: 'deck', question: 'Q', answer: 'A' }, now)

function workspace(): AppState {
  return { ...createInitialState(), decks: [{ id: 'deck', name: 'Science' }], cards: [card] }
}

function session(): StudySession {
  return {
    id: 'session', deckId: 'deck', mode: 'normal', intervalUnit: 'days', startedAt: now,
    status: 'active', phase: 'question', currentCardId: 'card', remainingCardIds: [], answers: [],
  }
}

describe('workspace validation', () => {
  it('accepts empty state and populated regular-card state', () => {
    expect(isAppState(createInitialState())).toBe(true)
    expect(isAppState(workspace())).toBe(true)
  })

  it.each([
    { schemaVersion: 2 }, { decks: null }, { cards: {} }, { clozeNotes: null },
    { settings: {} }, { settings: { intervalUnit: 'days', studyMode: 'normal', theme: 'invalid' } },
    { settings: { intervalUnit: 'hours', studyMode: 'normal' } },
    { settings: { intervalUnit: 'days', studyMode: 'other' } }, { session: undefined },
  ])('rejects invalid root fields: %j', fields => {
    expect(isAppState({ ...workspace(), ...fields })).toBe(false)
  })

  it.each([
    { box: undefined }, { box: 0 }, { box: 6 }, { box: 1.5 }, { box: '1' },
    { nextReviewAt: -1 }, { nextReviewAt: NaN }, { nextReviewAt: Infinity },
    { nextReviewAt: 8_640_000_000_000_001 }, { nextReviewAt: 'tomorrow' },
    { question: '  ' }, { answer: '' }, { id: '' }, { kind: 'other' }, { deckId: 'missing' },
  ])('rejects invalid card data: %j', fields => {
    expect(isAppState({ ...workspace(), cards: [{ ...card, ...fields }] })).toBe(false)
  })

  it.each([
    { decks: [{ id: 'deck', name: 'Science' }, { id: 'deck', name: 'Math' }] },
    { decks: [{ id: 'deck', name: 'Science' }, { id: 'other', name: 'SCIENCE' }] },
    { decks: [{ id: 'deck', name: '  ' }] }, { decks: [{ id: 'deck', name: ' Science ' }] },
  ])('rejects invalid deck identities and names: %j', ({ decks }) => {
    expect(isAppState({ ...workspace(), decks })).toBe(false)
  })

  it('rejects duplicate card IDs', () => {
    expect(isAppState({ ...workspace(), cards: [card, card] })).toBe(false)
  })
})

describe('cloze references', () => {
  const note = { id: 'note', deckId: 'deck', text: 'A [[cell]] lives.', blanks: [{ id: 'blank', answer: 'cell' }] }
  const cloze: Flashcard = { ...card, kind: 'cloze', noteId: 'note', blankId: 'blank', question: 'A […] lives.', answer: 'cell' }
  function clozeState(): AppState {
    return { ...workspace(), cards: [cloze], clozeNotes: [note] }
  }

  it('accepts notes paired with independently scheduled cards', () => {
    expect(isAppState(clozeState())).toBe(true)
  })

  it.each([
    { noteId: 'missing' }, { blankId: 'missing' }, { answer: 'different' }, { deckId: 'other' },
  ])('rejects broken cloze references: %j', fields => {
    expect(isAppState({ ...clozeState(), cards: [{ ...cloze, ...fields }] })).toBe(false)
  })

  it('rejects missing and duplicate generated cards for a blank', () => {
    expect(isAppState({ ...clozeState(), cards: [] })).toBe(false)
    expect(isAppState({ ...clozeState(), cards: [cloze, { ...cloze, id: 'duplicate' }] })).toBe(false)
  })

  it.each(['No blank', 'An [[unclosed blank', 'An [[]] blank', '[[cell]] [[extra]]', '[[outer [[cell]]'])('rejects mismatched or malformed note text: %j', text => {
    expect(isAppState({ ...clozeState(), clozeNotes: [{ ...note, text }] })).toBe(false)
  })
})

describe('session validation', () => {
  it('accepts a resumable session on a valid card', () => {
    expect(isAppState({ ...workspace(), session: session() })).toBe(true)
  })

  it.each([
    { deckId: 'missing' }, { currentCardId: 'missing' }, { remainingCardIds: ['card'] },
    { remainingCardIds: ['missing'] }, { phase: 'finished' }, { mode: 'other' },
    { intervalUnit: 'hours' }, { startedAt: -1 }, { answers: {} },
  ])('rejects invalid or inconsistent active sessions: %j', fields => {
    expect(isAppState({ ...workspace(), session: { ...session(), ...fields } })).toBe(false)
  })

  it('rejects queue cards from another deck', () => {
    expect(isAppState({ ...workspace(), decks: [...workspace().decks, { id: 'other', name: 'Math' }],
      cards: [card, { ...card, id: 'foreign', deckId: 'other' }], session: { ...session(), remainingCardIds: ['foreign'] } })).toBe(false)
  })

  const review = { cardId: 'card', outcome: 'correct', answeredAt: now + 1,
    before: { box: 1, nextReviewAt: now }, after: { box: 2, nextReviewAt: now + 172_800_000 } }
  const completed = { id: 'done', deckId: 'deck', mode: 'normal', intervalUnit: 'days', startedAt: now,
    status: 'completed', finishedAt: now + 2, finishReason: 'completed', answers: [review] }

  it('accepts completed results with valid records', () => {
    expect(isAppState({ ...workspace(), session: completed })).toBe(true)
  })

  it.each([
    { finishedAt: now - 1 }, { finishedAt: now }, { finishReason: 'other' },
    { answers: [review, review] }, { answers: [{ ...review, cardId: 'missing' }] },
    { answers: [{ ...review, outcome: 'timeout' }] }, { answers: [{ ...review, answeredAt: now - 1 }] },
    { answers: [{ ...review, after: { box: 6, nextReviewAt: now } }] },
  ])('rejects invalid results or review records: %j', fields => {
    expect(isAppState({ ...workspace(), session: { ...completed, ...fields } })).toBe(false)
  })

  it('rejects an already answered card in the active queue', () => {
    expect(isAppState({ ...workspace(), session: { ...session(), answers: [review] } })).toBe(false)
  })
})
