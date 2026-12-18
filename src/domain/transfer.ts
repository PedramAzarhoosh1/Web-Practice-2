import type { AppState } from './models'
import { isAppState } from './validation'

/** Transfer the full validated workspace so cloze cards and review progress round-trip. */
export function exportWorkspace(state: AppState): string {
  return JSON.stringify(state, null, 2)
}

export function parseWorkspace(text: string): { ok: true; state: AppState } | { ok: false; error: string } {
  try {
    const value: unknown = JSON.parse(text)
    if (isAppState(value)) return { ok: true, state: value }
  } catch {
    return { ok: false, error: 'The file is not valid JSON.' }
  }
  return { ok: false, error: 'The file is not a valid Leitner workspace.' }
}
