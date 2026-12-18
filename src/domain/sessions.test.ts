import { describe, expect, it } from 'vitest'
import { createInitialState, createRegularCard } from './create'
import { addCard, removeDeck } from './management'
import type { ChangeResult } from './management'
import type { ActiveStudySession, AppState, BoxNumber, CompletedStudySession } from './models'
import { setIntervalUnit } from './scheduling'
import { endStudySession, gradeStudyCard, nextReviewTime, redoStudyGrade, revealAnswer, sessionSummary, startStudySession, undoStudyGrade } from './sessions'
import { isAppState } from './validation'
import { loadState, saveState, STORAGE_KEY, updateStoredState } from '../storage/localState'
import type { StateStorage } from '../storage/localState'

const now = 1_800_000_000_000

function fixture(): AppState {
  const make = (id: string, deckId: string, due: number, box: BoxNumber = 1) => ({
    ...createRegularCard({ id, deckId, question: `Question ${id}`, answer: `Answer ${id}` }, due), box,
  })
  return {
    ...createInitialState(),
    decks: [{ id: 'a', name: 'Science' }, { id: 'b', name: 'Math' }],
    cards: [make('future', 'a', now + 5_000), make('second', 'a', now - 10_000, 3),
      make('foreign', 'b', now - 90_000), make('first', 'a', now - 30_000), make('third', 'a', now, 5)],
    settings: { intervalUnit: 'minutes', studyMode: 'normal' },
  }
}

function changed(result: ChangeResult): AppState {
  if (!result.ok) throw new Error(result.error)
  // Every successful transition must also be safe to persist and restore.
  expect(isAppState(result.state)).toBe(true)
  return result.state
}

function started(): AppState {
  return changed(startStudySession(fixture(), 'a', 'session', now))
}

function active(state: AppState): ActiveStudySession {
  if (state.session?.status !== 'active') throw new Error('Expected an active session')
  return state.session
}

function completed(state: AppState): CompletedStudySession {
  if (state.session?.status !== 'completed') throw new Error('Expected completed results')
  return state.session
}

function gradeCurrent(state: AppState, outcome: 'correct' | 'incorrect', time: number): AppState {
  const session = active(state)
  const revealed = session.phase === 'question' ? changed(revealAnswer(state, session.id, session.currentCardId)) : state
  return changed(gradeStudyCard(revealed, session.id, session.currentCardId, outcome, time))
}

describe('starting a session', () => {
  it('snapshots only the chosen deck’s due cards, oldest first, and preserves card state', () => {
    const state = fixture()
    const next = changed(startStudySession(state, 'a', 'session', now))
    expect(active(next)).toEqual({
      id: 'session', deckId: 'a', mode: 'normal', intervalUnit: 'minutes', startedAt: now,
      status: 'active', phase: 'question', currentCardId: 'first', remainingCardIds: ['second', 'third'], answers: [],
    })
    expect(next.cards).toBe(state.cards)
    expect(state.session).toBeNull()
  })

  it('refuses another session in either deck while one is unfinished', () => {
    const state = started()
    expect(startStudySession(state, 'a', 'another', now).ok).toBe(false)
    expect(startStudySession(state, 'b', 'another', now).ok).toBe(false)
    expect(active(state).id).toBe('session')
  })

  it('does not start on missing decks, empty decks or future-only decks', () => {
    expect(startStudySession(fixture(), 'missing', 'session', now).ok).toBe(false)
    expect(startStudySession({ ...fixture(), cards: [] }, 'a', 'session', now).ok).toBe(false)
    const state = fixture()
    expect(startStudySession({ ...state, cards: state.cards.filter(card => card.id === 'future') }, 'a', 'session', now).ok).toBe(false)
  })

  it('finds the nearest review only in the chosen deck, or null for an empty deck', () => {
    const cards = fixture().cards.filter(card => card.nextReviewAt > now)
    expect(nextReviewTime(cards, 'a')).toBe(now + 5_000)
    expect(nextReviewTime(cards, 'b')).toBeNull()
    expect(nextReviewTime([], 'a')).toBeNull()
  })

  it('permits a new session after results, replacing only the session slot', () => {
    const ended = changed(endStudySession(started(), 'session', now + 1_000))
    const next = changed(startStudySession(ended, 'b', 'new-session', now + 2_000))
    expect(active(next).deckId).toBe('b')
    expect(active(next).answers).toEqual([])
    expect(next.cards).toBe(ended.cards)
  })
})

describe('question, answer and grading transitions', () => {
  it('requires reveal, changes phase without touching cards, and rejects repeated reveal', () => {
    const state = started()
    expect(gradeStudyCard(state, 'session', 'first', 'correct', now + 1_000).ok).toBe(false)
    const revealed = changed(revealAnswer(state, 'session', 'first'))
    expect(active(revealed).phase).toBe('answer')
    expect(revealed.cards).toBe(state.cards)
    expect(revealAnswer(revealed, 'session', 'first').ok).toBe(false)
  })

  it('rejects reveal commands for another session or a noncurrent card', () => {
    expect(revealAnswer(started(), 'wrong-session', 'first').ok).toBe(false)
    expect(revealAnswer(started(), 'session', 'second').ok).toBe(false)
    expect(revealAnswer(fixture(), 'session', 'first').ok).toBe(false)
  })

  it('records progress and before/after snapshots once, then hides the next answer', () => {
    const state = started()
    const next = gradeCurrent(state, 'correct', now + 1_000)
    expect(active(next).phase).toBe('question')
    expect(active(next).currentCardId).toBe('second')
    expect(active(next).remainingCardIds).toEqual(['third'])
    expect(active(next).answers).toEqual([{
      cardId: 'first', outcome: 'correct', answeredAt: now + 1_000,
      before: { box: 1, nextReviewAt: now - 30_000 }, after: { box: 2, nextReviewAt: now + 121_000 },
    }])
    expect(next.cards.find(card => card.id === 'first')?.box).toBe(2)
    expect(state.cards.find(card => card.id === 'first')?.box).toBe(1)
    expect(next.cards.find(card => card.id === 'foreign')).toBe(state.cards.find(card => card.id === 'foreign'))
  })

  it('rejects stale duplicate grading even after the next card is revealed', () => {
    const graded = gradeCurrent(started(), 'correct', now + 1_000)
    const nextRevealed = changed(revealAnswer(graded, 'session', 'second'))
    expect(gradeStudyCard(nextRevealed, 'session', 'first', 'correct', now + 1_001).ok).toBe(false)
    expect(gradeStudyCard(nextRevealed, 'old-session', 'second', 'incorrect', now + 1_001).ok).toBe(false)
    expect(active(nextRevealed).answers).toHaveLength(1)
  })

  it('uses the session interval snapshot even if settings change during study', () => {
    const state = setIntervalUnit(started(), 'days')
    const next = gradeCurrent(state, 'correct', now + 1_000)
    expect(next.settings.intervalUnit).toBe('days')
    expect(next.cards.find(card => card.id === 'first')?.nextReviewAt).toBe(now + 121_000)
  })

  it('does not append newly added or newly due cards to the existing queue', () => {
    const state = changed(addCard(started(), 'new', 'a', { question: 'New question', answer: 'New answer' }, now + 60_000))
    const next = gradeCurrent(state, 'correct', now + 60_000)
    expect(active(next).remainingCardIds).toEqual(['third'])
    expect(active(next).currentCardId).toBe('second')
  })

  it('keeps timestamps valid if the clock moves backwards between answers', () => {
    let state = gradeCurrent(started(), 'correct', now + 10_000)
    state = gradeCurrent(state, 'incorrect', now - 10_000)
    expect(active(state).answers.map(answer => answer.answeredAt)).toEqual([now + 10_000, now + 10_000])
    const result = changed(endStudySession(state, 'session', now - 20_000))
    expect(completed(result).finishedAt).toBe(now + 10_000)
  })
})

describe('completion and results', () => {
  it('completes on the last answer and derives accurate counts, success, duration and box changes', () => {
    let state = gradeCurrent(started(), 'correct', now + 1_000)
    state = gradeCurrent(state, 'incorrect', now + 2_000)
    state = gradeCurrent(state, 'correct', now + 3_000)
    const session = completed(state)
    expect(session.finishReason).toBe('completed')
    expect(sessionSummary(session)).toEqual({ total: 3, correct: 2, incorrect: 1, successRate: 66.7,
      durationMs: 3_000, changedBoxes: 2, timeouts: 0 })
    expect('currentCardId' in session).toBe(false)
    expect(gradeStudyCard(state, 'session', 'third', 'correct', now + 4_000).ok).toBe(false)
    expect(revealAnswer(state, 'session', 'third').ok).toBe(false)
    expect(endStudySession(state, 'session', now + 4_000).ok).toBe(false)
  })

  it('can finish with zero answers, zero success and no changed cards', () => {
    const state = started()
    const next = changed(endStudySession(state, 'session', now + 1_000))
    expect(sessionSummary(completed(next))).toEqual({ total: 0, correct: 0, incorrect: 0, successRate: 0,
      durationMs: 1_000, changedBoxes: 0, timeouts: 0 })
    expect(next.cards).toBe(state.cards)
  })

  it('ends early after some grades without changing unanswered cards or grading the revealed card', () => {
    const state = gradeCurrent(started(), 'correct', now + 1_000)
    const revealed = changed(revealAnswer(state, 'session', 'second'))
    const next = changed(endStudySession(revealed, 'session', now + 2_000))
    expect(completed(next).finishReason).toBe('ended-early')
    expect(completed(next).answers).toHaveLength(1)
    expect(next.cards).toBe(revealed.cards)
    expect(next.cards.find(card => card.id === 'second')?.box).toBe(3)
    expect(next.cards.find(card => card.id === 'second')?.nextReviewAt).toBe(now - 10_000)
  })

  it('rejects ending an absent or different session', () => {
    expect(endStudySession(fixture(), 'session', now).ok).toBe(false)
    expect(endStudySession(started(), 'another', now).ok).toBe(false)
  })

  it('removes an unfinished session when its deck is deleted', () => {
    const next = changed(removeDeck(started(), 'a'))
    expect(next.session).toBeNull()
    expect(next.cards.map(card => card.id)).toEqual(['foreign'])
  })
})

describe('session persistence', () => {
  function memoryStorage() {
    const values = new Map<string, string>()
    const writes: string[] = []
    const storage: StateStorage = {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => { values.set(key, value); writes.push(value) },
    }
    return { storage, values, writes }
  }

  it('restores the same question and revealed answer with prior grades preserved, then continues', () => {
    const { storage } = memoryStorage()
    let state = gradeCurrent(started(), 'correct', now + 1_000)
    expect(saveState(state, () => storage).status).toBe('ready')
    const restoredQuestion = loadState(() => storage)
    expect(restoredQuestion.status).toBe('ready')
    expect(restoredQuestion.state).toEqual(state)
    expect(active(restoredQuestion.state).phase).toBe('question')
    state = changed(revealAnswer(restoredQuestion.state, 'session', 'second'))
    expect(saveState(state, () => storage).status).toBe('ready')
    const restoredAnswer = loadState(() => storage)
    expect(active(restoredAnswer.state).phase).toBe('answer')
    expect(active(restoredAnswer.state).answers).toHaveLength(1)
    state = gradeCurrent(restoredAnswer.state, 'incorrect', now + 2_000)
    state = gradeCurrent(state, 'correct', now + 3_000)
    expect(saveState(state, () => storage).status).toBe('ready')
    expect(loadState(() => storage).state).toEqual(state)
    expect(sessionSummary(completed(state)).correct).toBe(2)
  })

  it('writes the grade and card schedule together in one storage write', () => {
    const { storage, writes } = memoryStorage()
    const revealed = changed(revealAnswer(started(), 'session', 'first'))
    const previous = saveState(revealed, () => storage)
    writes.length = 0
    const next = changed(gradeStudyCard(revealed, 'session', 'first', 'correct', now + 1_000))
    expect(updateStoredState(previous, next, () => storage).status).toBe('ready')
    expect(writes).toHaveLength(1)
    const restored = loadState(() => storage).state
    expect(active(restored).answers).toHaveLength(1)
    expect(restored.cards.find(card => card.id === 'first')?.box).toBe(2)
  })

  it('keeps the complete updated session in memory if saving fails and preserves the prior snapshot', () => {
    const { storage, values } = memoryStorage()
    const revealed = changed(revealAnswer(started(), 'session', 'first'))
    const previous = saveState(revealed, () => storage)
    const oldJSON = values.get(STORAGE_KEY)
    const unavailable: StateStorage = { getItem: storage.getItem, setItem: () => { throw new Error('QuotaExceededError') } }
    const next = changed(gradeStudyCard(revealed, 'session', 'first', 'correct', now + 1_000))
    const failed = updateStoredState(previous, next, () => unavailable)
    expect(failed.status).toBe('write-error')
    expect(failed.state).toBe(next)
    expect(values.get(STORAGE_KEY)).toBe(oldJSON)
    expect(saveState(failed.state, () => storage).status).toBe('ready')
    expect(loadState(() => storage).state).toEqual(next)
  })
})

describe('last grade undo and redo', () => {
  it('restores progress and queue, then reapplies the exact grade and due time', () => {
    const initial = started()
    const graded = gradeCurrent(initial, 'correct', now + 100)
    const review = active(graded).answers[0]
    if (!review) throw new Error('Expected a review')
    const undone = changed(undoStudyGrade(graded, 'session', review))
    expect(undone.cards).toEqual(initial.cards)
    expect(active(undone)).toEqual({ ...active(initial), phase: 'answer' })
    expect(changed(redoStudyGrade(undone, 'session', review))).toEqual(graded)

    const replacement = gradeCurrent(undone, 'incorrect', now + 200)
    expect(redoStudyGrade(replacement, 'session', review).ok).toBe(false)
    expect(undoStudyGrade(replacement, 'session', review).ok).toBe(false)
  })

  it('rejects history commands after the session ends or in timed mode', () => {
    const graded = gradeCurrent(started(), 'correct', now + 100)
    const session = active(graded)
    const review = session.answers[0]
    if (!review) throw new Error('Expected a review')
    const ended = changed(endStudySession(graded, session.id, now + 200))
    expect(undoStudyGrade(ended, session.id, review).ok).toBe(false)
    expect(undoStudyGrade({ ...graded, session: { ...session, mode: 'timed' } }, session.id, review).ok).toBe(false)
  })

  it('can immediately start again in the same deck after ending early', () => {
    const graded = gradeCurrent(started(), 'incorrect', now + 100)
    const ended = changed(endStudySession(graded, 'session', now + 200))
    const next = changed(startStudySession(ended, 'a', 'again', now + 200))
    expect(active(next).currentCardId).toBe('second')
    expect(active(next).remainingCardIds).toEqual(['third'])
    expect(next.cards).toBe(ended.cards)
  })
})
