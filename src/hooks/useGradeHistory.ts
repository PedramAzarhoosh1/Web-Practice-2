import { useState } from 'react'
import type { ChangeResult } from '../domain/management'
import type { AppState, ReviewRecord } from '../domain/models'
import { redoStudyGrade, undoStudyGrade } from '../domain/sessions'

type Change = (state: AppState) => ChangeResult
type Dispatch = (change: Change) => string | null

interface History {
  sessionId: string
  answers: readonly ReviewRecord[]
  review: ReviewRecord
  action: 'undo' | 'redo'
}

export function useGradeHistory(state: AppState, dispatch: Dispatch) {
  const [history, setHistory] = useState<History | null>(null)
  const session = state.session
  const action = session?.status === 'active' && session.id === history?.sessionId &&
    session.answers === history.answers ? history.action : null

  function track(change: Change, redo?: ReviewRecord) {
    let next: History | null = null
    const error = dispatch(current => {
      const result = change(current)
      const session = result.ok ? result.state.session : null
      if (session?.status === 'active' && session.mode === 'normal') {
        const review = redo ?? session.answers.at(-1)
        if (review) next = { sessionId: session.id, answers: session.answers, review, action: redo ? 'redo' : 'undo' }
      }
      return result
    })
    if (!error) setHistory(next)
    return error
  }

  function run() {
    if (!action || !history) return null
    return track(current => {
      if (current.session?.answers !== history.answers) return { ok: false, error: 'The current study grade has changed.' }
      return action === 'undo'
        ? undoStudyGrade(current, history.sessionId, history.review)
        : redoStudyGrade(current, history.sessionId, history.review)
    }, action === 'undo' ? history.review : undefined)
  }

  return { action, run, track, clear: () => setHistory(null) }
}
