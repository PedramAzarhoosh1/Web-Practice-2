import { createRegularCard } from './create'
import type { AppState, StudySession, Timestamp } from './models'
import { isDue } from './scheduling'

export type ChangeResult =
  | { readonly ok: true; readonly state: AppState }
  | { readonly ok: false; readonly error: string }

function failure(error: string): ChangeResult {
  return { ok: false, error }
}

function deckNameError(state: AppState, name: string, exceptId?: string): string | null {
  if (!name.trim()) return 'Enter a deck name.'
  if (state.decks.some(deck => deck.id !== exceptId && deck.name.toLowerCase() === name.trim().toLowerCase())) {
    return 'A deck with this name already exists.'
  }
  return null
}

export function addDeck(state: AppState, id: string, name: string): ChangeResult {
  const error = deckNameError(state, name)
  if (error) return failure(error)
  if (state.decks.some(deck => deck.id === id)) return failure('This deck ID is already in use.')
  return { ok: true, state: { ...state, decks: [...state.decks, { id, name: name.trim() }] } }
}

export function renameDeck(state: AppState, id: string, name: string): ChangeResult {
  if (!state.decks.some(deck => deck.id === id)) return failure('Deck not found.')
  const error = deckNameError(state, name, id)
  if (error) return failure(error)
  return { ok: true, state: { ...state, decks: state.decks.map(deck => deck.id === id ? { ...deck, name: name.trim() } : deck) } }
}

/** Confirmation belongs to the UI; removal is one atomic state change. */
export function removeDeck(state: AppState, id: string): ChangeResult {
  if (!state.decks.some(deck => deck.id === id)) return failure('Deck not found.')
  return {
    ok: true,
    state: {
      ...state,
      decks: state.decks.filter(deck => deck.id !== id),
      cards: state.cards.filter(card => card.deckId !== id),
      clozeNotes: state.clozeNotes.filter(note => note.deckId !== id),
      session: state.session?.deckId === id ? null : state.session,
    },
  }
}

export interface CardContent {
  readonly question: string
  readonly answer: string
}

function cardContentError(content: CardContent): string | null {
  if (!content.question.trim()) return 'Enter a question.'
  if (!content.answer.trim()) return 'Enter an answer.'
  return null
}

export function addCard(state: AppState, id: string, deckId: string, content: CardContent, now: Timestamp): ChangeResult {
  if (!state.decks.some(deck => deck.id === deckId)) return failure('Deck not found.')
  const error = cardContentError(content)
  if (error) return failure(error)
  if (state.cards.some(card => card.id === id)) return failure('This card ID is already in use.')
  const card = createRegularCard({ id, deckId, question: content.question.trim(), answer: content.answer.trim() }, now)
  return { ok: true, state: { ...state, cards: [...state.cards, card] } }
}

export function editCard(state: AppState, id: string, content: CardContent): ChangeResult {
  const card = state.cards.find(item => item.id === id)
  if (!card) return failure('Card not found.')
  if (card.kind !== 'regular') return failure('Edit this card through its cloze note.')
  const error = cardContentError(content)
  if (error) return failure(error)
  return {
    ok: true,
    state: {
      ...state,
      cards: state.cards.map(item => item.id === id ? { ...item, question: content.question.trim(), answer: content.answer.trim() } : item),
    },
  }
}

export function removeCard(state: AppState, id: string): ChangeResult {
  const card = state.cards.find(item => item.id === id)
  if (!card) return failure('Card not found.')
  if (card.kind !== 'regular') return failure('Delete this card through its cloze note.')
  return { ok: true, state: {
    ...state,
    cards: state.cards.filter(item => item.id !== id),
    session: sessionAfterRemovingCards(state.session, new Set([id])),
  } }
}

export function sessionAfterRemovingCards(session: StudySession | null, ids: ReadonlySet<string>) {
  if (!session) return null
  const referenced = session.answers.some(answer => ids.has(answer.cardId)) ||
    (session.status === 'active' && (ids.has(session.currentCardId) || session.remainingCardIds.some(id => ids.has(id))))
  return referenced ? null : session
}

export function deckCounts(state: AppState, deckId: string, now: Timestamp) {
  const cards = state.cards.filter(card => card.deckId === deckId)
  return { total: cards.length, due: cards.filter(card => isDue(card, now)).length }
}
