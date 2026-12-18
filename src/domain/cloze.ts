import { parseCloze } from './clozeSyntax'
import { sessionAfterRemovingCards } from './management'
import type { ChangeResult } from './management'
import type { AppState, ClozeBlank, ClozeCard, Timestamp } from './models'

export function saveClozeNote(
  state: AppState, deckId: string, noteId: string | null, source: string,
  now: Timestamp, newId: () => string,
): ChangeResult {
  const text = source.trim()
  const markers = parseCloze(text)
  if (!markers) return { ok: false, error: 'Use [[answer]] for at least one blank. Close every marker and give each blank an answer.' }
  if (!state.decks.some(deck => deck.id === deckId)) return { ok: false, error: 'Deck not found.' }
  const previous = state.clozeNotes.find(note => note.id === noteId && note.deckId === deckId)
  if (noteId !== null && !previous) return { ok: false, error: 'Cloze note not found.' }
  const id = previous?.id ?? newId()
  if (!previous && state.clozeNotes.some(note => note.id === id)) return { ok: false, error: 'This note ID is already in use.' }

  const unused = new Map<string, ClozeBlank[]>()
  for (const blank of previous?.blanks ?? []) {
    const matches = unused.get(blank.answer) ?? []
    matches.push(blank)
    unused.set(blank.answer, matches)
  }

  const oldCards = state.cards.filter(card => card.kind === 'cloze' && card.noteId === id)
  const entries = markers.map(marker => ({ ...marker, blank: unused.get(marker.answer)?.shift() ?? { id: newId(), answer: marker.answer } }))
  const blanks = entries.map(({ blank }) => blank)
  const generated = entries.map(({ start, end, blank }): ClozeCard => {
    const existing = oldCards.find(card => card.kind === 'cloze' && card.blankId === blank.id)
    const hide = (part: string) => part.replace(/\[\[([^\[\]]+)\]\]/g, (_, answer: string) => answer.trim())
    return {
      kind: 'cloze', id: existing?.id ?? newId(), deckId, noteId: id, blankId: blank.id,
      question: hide(text.slice(0, start)) + '[…]' + hide(text.slice(end)), answer: blank.answer,
      box: existing?.box ?? 1, nextReviewAt: existing?.nextReviewAt ?? now,
    }
  })
  const byId = new Map(generated.map(card => [card.id, card]))
  const oldIds = new Set(oldCards.map(card => card.id))
  if (new Set(blanks.map(blank => blank.id)).size !== blanks.length || byId.size !== generated.length ||
    state.cards.some(card => !oldIds.has(card.id) && byId.has(card.id))) {
    return { ok: false, error: 'Could not allocate unique cloze card IDs.' }
  }
  const removedIds = new Set(oldCards.filter(card => !byId.has(card.id)).map(card => card.id))
  const note = { id, deckId, text, blanks }
  return { ok: true, state: {
    ...state,
    cards: [
      ...state.cards.filter(card => !removedIds.has(card.id)).map(card => byId.get(card.id) ?? card),
      ...generated.filter(card => !oldIds.has(card.id)),
    ],
    clozeNotes: previous ? state.clozeNotes.map(item => item.id === id ? note : item) : [...state.clozeNotes, note],
    session: sessionAfterRemovingCards(state.session, removedIds),
  } }
}

export function removeClozeNote(state: AppState, noteId: string): ChangeResult {
  if (!state.clozeNotes.some(note => note.id === noteId)) return { ok: false, error: 'Cloze note not found.' }
  const ids = new Set(state.cards.flatMap(card => card.kind === 'cloze' && card.noteId === noteId ? [card.id] : []))
  return { ok: true, state: {
    ...state,
    cards: state.cards.filter(card => !ids.has(card.id)),
    clozeNotes: state.clozeNotes.filter(note => note.id !== noteId),
    session: sessionAfterRemovingCards(state.session, ids),
  } }
}
