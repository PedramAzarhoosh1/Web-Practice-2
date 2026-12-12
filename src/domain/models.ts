/** Milliseconds since the Unix epoch, suitable for JSON and Date.now(). */
export type Timestamp = number

export type BoxNumber = 1 | 2 | 3 | 4 | 5
export type IntervalUnit = 'days' | 'minutes'
export type StudyMode = 'normal' | 'timed'
export type Theme = 'light' | 'dark'

export interface Deck {
  readonly id: string
  readonly name: string
}

export interface ReviewProgress {
  readonly box: BoxNumber
  readonly nextReviewAt: Timestamp
}

interface CardBase extends ReviewProgress {
  readonly id: string
  readonly deckId: Deck['id']
  readonly question: string
  readonly answer: string
}

export interface RegularCard extends CardBase {
  readonly kind: 'regular'
}

/** Stable identity is independent of the blank's position in the note. */
export interface ClozeBlank {
  readonly id: string
  readonly answer: string
}

export interface ClozeNote {
  readonly id: string
  readonly deckId: Deck['id']
  /** Original text containing [[blank]] markers. */
  readonly text: string
  /** One entry per marker, in source order; edits preserve unchanged IDs. */
  readonly blanks: readonly ClozeBlank[]
}

export interface ClozeCard extends CardBase {
  readonly kind: 'cloze'
  readonly noteId: ClozeNote['id']
  readonly blankId: ClozeBlank['id']
}

export type Flashcard = RegularCard | ClozeCard

/** Timeout is a distinct incorrect outcome for result reporting. */
export type ReviewOutcome = 'correct' | 'incorrect' | 'timeout'

export interface ReviewRecord {
  readonly cardId: Flashcard['id']
  readonly outcome: ReviewOutcome
  readonly answeredAt: Timestamp
  /** Snapshots support box-change reporting and future undo/redo. */
  readonly before: ReviewProgress
  readonly after: ReviewProgress
}

interface SessionBase {
  readonly id: string
  readonly deckId: Deck['id']
  readonly mode: StudyMode
  /** Snapshot the setting so an ongoing session has consistent intervals. */
  readonly intervalUnit: IntervalUnit
  readonly startedAt: Timestamp
  readonly answers: readonly ReviewRecord[]
}

export interface ActiveStudySession extends SessionBase {
  readonly status: 'active'
  readonly phase: 'question' | 'answer'
  readonly currentCardId: Flashcard['id']
  /** Due-time order, excluding the current and already answered cards. */
  readonly remainingCardIds: readonly Flashcard['id'][]
}

export interface CompletedStudySession extends SessionBase {
  readonly status: 'completed'
  readonly finishedAt: Timestamp
  readonly finishReason: 'completed' | 'ended-early'
}

export type StudySession = ActiveStudySession | CompletedStudySession

export interface Settings {
  /** Optional so workspaces saved before theme support remain valid. */
  readonly theme?: Theme
  readonly intervalUnit: IntervalUnit
  readonly studyMode: StudyMode
}

/** Persist as a single versioned document; validate on every external read. */
export interface AppState {
  readonly schemaVersion: 1
  readonly decks: readonly Deck[]
  readonly cards: readonly Flashcard[]
  readonly clozeNotes: readonly ClozeNote[]
  /** One slot permits at most one unfinished session. */
  readonly session: StudySession | null
  readonly settings: Settings
}
