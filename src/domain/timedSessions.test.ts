import { describe, expect, it } from 'vitest'
import { createInitialState, createRegularCard } from './create'
import type { ChangeResult } from './management'
import type { AppState } from './models'
import { endStudySession, gradeStudyCard, revealAnswer, sessionSummary, startStudySession } from './sessions'
import { createDeadline, secondsRemaining } from './timing'
import { isAppState } from './validation'
import { loadState, saveState } from '../storage/localState'

const now = 1_800_000_000_000
const timer = createDeadline('session', 'first', now)

function changed(result: ChangeResult): AppState {
  if (!result.ok) throw new Error(result.error)
  expect(isAppState(result.state)).toBe(true)
  return result.state
}

function started(): AppState {
  const state: AppState = {
    ...createInitialState(), decks: [{ id: 'deck', name: 'Timed practice' }],
    settings: { intervalUnit: 'minutes', studyMode: 'timed' },
    cards: [
      { ...createRegularCard({ id: 'first', deckId: 'deck', question: 'Q1', answer: 'A1' }, now - 1), box: 4 },
      createRegularCard({ id: 'second', deckId: 'deck', question: 'Q2', answer: 'A2' }, now),
    ],
  }
  return changed(startStudySession(state, 'deck', 'session', now))
}

describe('timed session rules', () => {
  it('snapshots timed mode and uses a 15-second deadline', () => {
    expect(started().session?.mode).toBe('timed')
    expect(timer.expiresAt).toBe(now + 15_000)
    expect(secondsRemaining(timer, now)).toBe(15)
    expect(secondsRemaining(timer, now + 10_000)).toBe(5)
    expect(secondsRemaining(timer, now + 14_999)).toBe(1)
    expect(secondsRemaining(timer, now + 15_000)).toBe(0)
  })

  it('does not reset the deadline when the answer is revealed', () => {
    const revealed = changed(revealAnswer(started(), 'session', 'first', now + 9_000, timer))
    expect(revealed.session?.status === 'active' && revealed.session.phase).toBe('answer')
    expect(timer.expiresAt).toBe(now + 15_000)
    expect(secondsRemaining(timer, now + 9_000)).toBe(6)
  })

  it('allows a grade just before the deadline and schedules from that answer time', () => {
    const revealed = changed(revealAnswer(started(), 'session', 'first', now + 1_000, timer))
    const next = changed(gradeStudyCard(revealed, 'session', 'first', 'correct', now + 14_999, timer))
    expect(next.session?.answers[0]?.outcome).toBe('correct')
    expect(next.cards.find(card => card.id === 'first')?.box).toBe(5)
    expect(next.cards.find(card => card.id === 'first')?.nextReviewAt).toBe(now + 14_999 + 16 * 60_000)
  })

  it.each(['question', 'answer'])('expires an unrevealed or revealed card exactly once: %s phase', phase => {
    const state = phase === 'answer' ? changed(revealAnswer(started(), 'session', 'first', now, timer)) : started()
    const next = changed(gradeStudyCard(state, 'session', 'first', 'timeout', now + 15_000, timer))
    expect(next.session?.answers[0]?.outcome).toBe('timeout')
    expect(next.cards.find(card => card.id === 'first')?.box).toBe(1)
    expect(next.cards.find(card => card.id === 'first')?.nextReviewAt).toBe(now + 75_000)
    expect(next.session?.status === 'active' && next.session.currentCardId).toBe('second')
    expect(next.session?.status === 'active' && next.session.phase).toBe('question')
    expect(gradeStudyCard(next, 'session', 'first', 'timeout', now + 15_001, timer).ok).toBe(false)
  })

  it('turns a click at the deadline into a timeout even before the interval callback runs', () => {
    const revealed = changed(revealAnswer(started(), 'session', 'first', now, timer))
    const next = changed(gradeStudyCard(revealed, 'session', 'first', 'correct', now + 15_000, timer))
    expect(next.session?.answers[0]?.outcome).toBe('timeout')
  })

  it('expires instead of revealing when a throttled tab receives a late reveal click', () => {
    const next = changed(revealAnswer(started(), 'session', 'first', now + 90_000, timer))
    expect(next.session?.answers[0]?.outcome).toBe('timeout')
    expect(next.session?.answers).toHaveLength(1)
  })

  it('rejects premature timeouts and grading before reveal', () => {
    expect(gradeStudyCard(started(), 'session', 'first', 'timeout', now + 14_999, timer).ok).toBe(false)
    expect(gradeStudyCard(started(), 'session', 'first', 'correct', now + 1_000, timer).ok).toBe(false)
  })

  it('rejects missing or stale deadline identities', () => {
    expect(gradeStudyCard(started(), 'session', 'first', 'timeout', now + 15_000).ok).toBe(false)
    expect(gradeStudyCard(started(), 'session', 'first', 'timeout', now + 15_000, { ...timer, cardId: 'other' }).ok).toBe(false)
    expect(revealAnswer(started(), 'session', 'first', now, { ...timer, sessionId: 'other' }).ok).toBe(false)
  })

  it('rejects both orderings of duplicate timeout/click races without touching the next card', () => {
    const revealed = changed(revealAnswer(started(), 'session', 'first', now, timer))
    const clicked = changed(gradeStudyCard(revealed, 'session', 'first', 'correct', now + 14_999, timer))
    expect(gradeStudyCard(clicked, 'session', 'first', 'timeout', now + 15_000, timer).ok).toBe(false)
    const expired = changed(gradeStudyCard(revealed, 'session', 'first', 'timeout', now + 15_000, timer))
    expect(gradeStudyCard(expired, 'session', 'first', 'correct', now + 15_001, timer).ok).toBe(false)
    expect(expired.cards.find(card => card.id === 'second')?.box).toBe(1)
    expect(expired.session?.answers).toHaveLength(1)
  })

  it('reports timeout counts alongside incorrect answers and keeps zero changed boxes accurate', () => {
    const first = changed(gradeStudyCard(started(), 'session', 'first', 'timeout', now + 15_000, timer))
    const secondTimer = createDeadline('session', 'second', now + 15_000)
    const next = changed(gradeStudyCard(first, 'session', 'second', 'timeout', now + 30_000, secondTimer))
    if (next.session?.status !== 'completed') throw new Error('Expected results')
    expect(sessionSummary(next.session)).toEqual({ total: 2, correct: 0, incorrect: 2, successRate: 0,
      durationMs: 30_000, changedBoxes: 1, timeouts: 2 })
  })

  it('counts an expired card before ending early, but leaves the next card untouched', () => {
    const next = changed(endStudySession(started(), 'session', now + 20_000, timer))
    expect(next.session?.status).toBe('completed')
    expect(next.session?.answers[0]?.outcome).toBe('timeout')
    expect(next.cards.find(card => card.id === 'second')?.nextReviewAt).toBe(now)
  })

  it('ends before expiry without changing any unanswered card', () => {
    const state = started()
    const next = changed(endStudySession(state, 'session', now + 1_000, timer))
    expect(next.session?.answers).toEqual([])
    expect(next.cards).toBe(state.cards)
  })

  it('restores grades/phase but creates a fresh deadline after reload without persisting the old one', () => {
    const first = changed(gradeStudyCard(started(), 'session', 'first', 'timeout', now + 15_000, timer))
    const secondTimer = createDeadline('session', 'second', now + 15_000)
    const revealed = changed(revealAnswer(first, 'session', 'second', now + 20_000, secondTimer))
    let json: string | null = null
    const storage = { getItem: () => json, setItem: (_key: string, value: string) => { json = value } }
    expect(saveState(revealed, () => storage).status).toBe('ready')
    expect(json).not.toContain('expiresAt')
    const restored = loadState(() => storage).state
    expect(restored).toEqual(revealed)
    const restarted = createDeadline('session', 'second', now + 25_000)
    expect(secondsRemaining(restarted, now + 25_000)).toBe(15)
    const next = changed(gradeStudyCard(restored, 'session', 'second', 'correct', now + 35_000, restarted))
    expect(next.session?.answers.map(answer => answer.outcome)).toEqual(['timeout', 'correct'])
  })

  it('does not time out a normal session', () => {
    const state = started()
    if (state.session?.status !== 'active') throw new Error('Expected active session')
    const normal: AppState = { ...state, session: { ...state.session, mode: 'normal' } }
    expect(gradeStudyCard(normal, 'session', 'first', 'timeout', now + 15_000, timer).ok).toBe(false)
  })
})
