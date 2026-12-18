import { expect, it } from 'vitest'
import { removeClozeNote, saveClozeNote } from './cloze'
import { createInitialState } from './create'
import type { ChangeResult } from './management'
import type { AppState, Flashcard } from './models'
import { startStudySession } from './sessions'
import { parseWorkspace, exportWorkspace } from './transfer'

const base: AppState = { ...createInitialState(), decks: [{ id: 'deck', name: 'Science' }] }

function fixture() {
  let counter = 0
  const newId = () => `id-${++counter}`
  const state = unwrap(saveClozeNote(base, 'deck', null, '[[Earth]] orbits [[Sun]].', 100, newId))
  return { state, newId, noteId: state.clozeNotes[0]?.id ?? '' }
}

function unwrap(result: ChangeResult) {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

it.each(['plain text', '[[ ]]', '[[open', 'stray ]] [[valid]]', '[[nested [[blank]]]]'])('rejects invalid text: %s', text => {
  expect(saveClozeNote(base, 'deck', null, text, 0, () => { throw new Error('IDs should not be allocated') }).ok).toBe(false)
})

it('generates one independently scheduled card per marker and round trips through import', () => {
  const { state } = fixture()
  expect(state.cards).toMatchObject([
    { question: '[…] orbits Sun.', answer: 'Earth', box: 1, nextReviewAt: 100 },
    { question: 'Earth orbits […].', answer: 'Sun', box: 1, nextReviewAt: 100 },
  ])
  expect(parseWorkspace(exportWorkspace(state))).toEqual({ ok: true, state })
})

it('keeps moved and repeated blank identities and progress while adding and removing cards', () => {
  const { state, newId, noteId } = fixture()
  const advanced = { ...state, cards: state.cards.map<Flashcard>(card => card.answer === 'Sun' ? { ...card, box: 3, nextReviewAt: 1234 } : card) }
  const edited = unwrap(saveClozeNote(advanced, 'deck', noteId, '[[Moon]] circles Earth. [[Sun]] is [[Sun]].', 300, newId))
  expect(edited.cards.some(card => card.answer === 'Earth')).toBe(false)
  const [retained, added] = edited.cards.filter(card => card.answer === 'Sun')
  expect(retained).toMatchObject({ id: state.cards[1]?.id, question: 'Moon circles Earth. […] is Sun.', box: 3, nextReviewAt: 1234 })
  expect(added).toMatchObject({ question: 'Moon circles Earth. Sun is […].', box: 1, nextReviewAt: 300 })
  const oneSun = unwrap(saveClozeNote(edited, 'deck', noteId, '[[Sun]] remains.', 400, newId))
  expect(oneSun.cards).toMatchObject([{ id: retained?.id, box: 3, nextReviewAt: 1234 }])
  expect(parseWorkspace(exportWorkspace(oneSun)).ok).toBe(true)
})

it('keeps an active session when only blanks are added and clears it when a referenced card is removed', () => {
  const { state, newId, noteId } = fixture()
  const active = unwrap(startStudySession(state, 'deck', 'session', 100))
  const expanded = unwrap(saveClozeNote(active, 'deck', noteId, '[[Earth]] orbits [[Sun]] near [[Moon]].', 110, newId))
  expect(expanded.session).toBe(active.session)
  const shrunk = unwrap(saveClozeNote(expanded, 'deck', noteId, '[[Sun]] and [[Moon]].', 120, newId))
  expect(shrunk.session).toBeNull()
  expect(unwrap(removeClozeNote(shrunk, noteId))).toMatchObject({ cards: [], clozeNotes: [] })
})
