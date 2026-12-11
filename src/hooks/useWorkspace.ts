import { useRef, useState } from 'react'
import type { ChangeResult } from '../domain/management'
import type { AppState } from '../domain/models'
import { loadState, saveState, updateStoredState } from '../storage/localState'
import type { StoredState } from '../storage/localState'

export function useWorkspace() {
  const [stored, setStored] = useState(() => loadState())
  const latest = useRef(stored)

  function commit(next: StoredState) {
    latest.current = next
    setStored(next)
  }

  function applyChange(result: ChangeResult): string | null {
    if (!result.ok) return result.error
    commit(updateStoredState(latest.current, result.state))
    return null
  }

  /** Read the latest state synchronously, including between rapid clicks. */
  function dispatch(change: (state: AppState) => ChangeResult): string | null {
    return applyChange(change(latest.current.state))
  }

  function retrySave() {
    commit(saveState(latest.current.state))
  }

  return { stored, applyChange, dispatch, retrySave }
}
