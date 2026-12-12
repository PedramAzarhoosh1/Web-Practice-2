import type {
  AppState, ClozeBlank, ClozeNote, Deck, Flashcard, ReviewProgress,
  ReviewRecord, Settings, StudySession,
} from './models'

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isArray(value: unknown): value is unknown[] {
  return Array.isArray(value)
}

function arrayOf<T>(value: unknown, guard: (item: unknown) => item is T): value is T[] {
  return isArray(value) && value.every(guard)
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isTimestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 8_640_000_000_000_000
}

function isDeck(value: unknown): value is Deck {
  return isObject(value) && isText(value.id) && isText(value.name) && value.name === value.name.trim()
}

function isProgress(value: unknown): value is ReviewProgress {
  return isObject(value) &&
    (value.box === 1 || value.box === 2 || value.box === 3 || value.box === 4 || value.box === 5) &&
    isTimestamp(value.nextReviewAt)
}

function isCard(value: unknown): value is Flashcard {
  if (!isObject(value) || !isProgress(value)) return false
  if (!isText(value.id) || !isText(value.deckId) || !isText(value.question) || !isText(value.answer)) return false
  return value.kind === 'regular' ||
    (value.kind === 'cloze' && isText(value.noteId) && isText(value.blankId))
}

function isBlank(value: unknown): value is ClozeBlank {
  return isObject(value) && isText(value.id) && isText(value.answer)
}

function unique(values: readonly string[]): boolean {
  return new Set(values).size === values.length
}

function isNote(value: unknown): value is ClozeNote {
  if (!isObject(value) || !isText(value.id) || !isText(value.deckId) || !isText(value.text) || !arrayOf(value.blanks, isBlank)) return false
  const markers = [...value.text.matchAll(/\[\[([^\[\]]+)\]\]/g)]
  const remainder = value.text.replace(/\[\[([^\[\]]+)\]\]/g, '')
  const blanks = value.blanks
  return blanks.length > 0 && unique(blanks.map(blank => blank.id)) &&
    !remainder.includes('[[') && !remainder.includes(']]') &&
    markers.length === blanks.length &&
    markers.every((marker, index) => marker[1]?.trim() === blanks[index]?.answer)
}

function isSettings(value: unknown): value is Settings {
  return isObject(value) && (value.intervalUnit === 'days' || value.intervalUnit === 'minutes') &&
    (value.theme === undefined || value.theme === 'light' || value.theme === 'dark') &&
    (value.studyMode === 'normal' || value.studyMode === 'timed')
}

function isReview(value: unknown): value is ReviewRecord {
  return isObject(value) && isText(value.cardId) && isTimestamp(value.answeredAt) &&
    (value.outcome === 'correct' || value.outcome === 'incorrect' || value.outcome === 'timeout') &&
    isProgress(value.before) && isProgress(value.after)
}

function isSession(value: unknown): value is StudySession {
  if (!isObject(value) || !isText(value.id) || !isText(value.deckId) || !isTimestamp(value.startedAt) ||
    (value.mode !== 'normal' && value.mode !== 'timed') ||
    (value.intervalUnit !== 'days' && value.intervalUnit !== 'minutes') || !arrayOf(value.answers, isReview)) return false
  if (value.status === 'active') {
    return (value.phase === 'question' || value.phase === 'answer') &&
      isText(value.currentCardId) && arrayOf(value.remainingCardIds, isText)
  }
  return value.status === 'completed' && isTimestamp(value.finishedAt) && value.finishedAt >= value.startedAt &&
    (value.finishReason === 'completed' || value.finishReason === 'ended-early')
}

function validSessionReferences(state: AppState): boolean {
  const session = state.session
  if (session === null) return true
  if (!state.decks.some(deck => deck.id === session.deckId)) return false
  const cards = new Set(state.cards.filter(card => card.deckId === session.deckId).map(card => card.id))
  const answeredIds = session.answers.map(answer => answer.cardId)
  if (!unique(answeredIds)) return false
  let previousTime = session.startedAt
  for (const answer of session.answers) {
    if (!cards.has(answer.cardId) || answer.answeredAt < previousTime ||
      (session.mode === 'normal' && answer.outcome === 'timeout') ||
      (session.status === 'completed' && answer.answeredAt > session.finishedAt)) return false
    previousTime = answer.answeredAt
  }
  if (session.status === 'completed') return true
  const queue = [session.currentCardId, ...session.remainingCardIds]
  return unique(queue) && queue.every(id => cards.has(id) && !answeredIds.includes(id))
}

function validReferences(state: AppState): boolean {
  const decks = new Set(state.decks.map(deck => deck.id))
  if (!unique(state.decks.map(deck => deck.id)) ||
    !unique(state.decks.map(deck => deck.name.toLowerCase())) ||
    !unique(state.cards.map(card => card.id)) || !unique(state.clozeNotes.map(note => note.id))) return false
  if (!state.cards.every(card => decks.has(card.deckId)) || !state.clozeNotes.every(note => decks.has(note.deckId))) return false
  const notes = new Map(state.clozeNotes.map(note => [note.id, note]))
  const generated = new Set<string>()
  for (const card of state.cards) {
    if (card.kind !== 'cloze') continue
    const note = notes.get(card.noteId)
    const blank = note?.blanks.find(item => item.id === card.blankId)
    const key = JSON.stringify([card.noteId, card.blankId])
    if (!note || note.deckId !== card.deckId || !blank || blank.answer !== card.answer || generated.has(key)) return false
    generated.add(key)
  }
  if (!state.clozeNotes.every(note => note.blanks.every(blank => generated.has(JSON.stringify([note.id, blank.id]))))) return false
  return validSessionReferences(state)
}

/** JSON is untrusted: validate structure first, then relationships. */
export function isAppState(value: unknown): value is AppState {
  if (!isObject(value) || value.schemaVersion !== 1 || !arrayOf(value.decks, isDeck) ||
    !arrayOf(value.cards, isCard) || !arrayOf(value.clozeNotes, isNote) || !isSettings(value.settings) ||
    !(value.session === null || isSession(value.session))) return false
  return validReferences({
    schemaVersion: 1, decks: value.decks, cards: value.cards, clozeNotes: value.clozeNotes,
    settings: value.settings, session: value.session,
  })
}
