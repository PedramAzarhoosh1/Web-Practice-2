import type { AppState, Deck, RegularCard, Timestamp } from './models'

export interface NewRegularCardInput {
  readonly id: string
  readonly deckId: Deck['id']
  readonly question: string
  readonly answer: string
}

/** Accept validated content and a unique ID supplied by the calling layer. */
export function createRegularCard(
  input: NewRegularCardInput,
  now: Timestamp,
): RegularCard {
  return {
    kind: 'regular',
    id: input.id,
    deckId: input.deckId,
    question: input.question,
    answer: input.answer,
    box: 1,
    nextReviewAt: now,
  }
}

export function createInitialState(): AppState {
  return {
    schemaVersion: 1,
    decks: [],
    cards: [],
    clozeNotes: [],
    session: null,
    settings: {
      intervalUnit: 'days',
      studyMode: 'normal',
    },
  }
}
