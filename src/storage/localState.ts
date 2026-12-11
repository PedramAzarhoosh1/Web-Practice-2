import { createInitialState } from '../domain/create'
import type { AppState } from '../domain/models'
import { isAppState } from '../domain/validation'

export const STORAGE_KEY = 'leitner.state.v1'

export interface StateStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export type StorageProvider = () => StateStorage
export type StorageStatus = 'ready' | 'invalid' | 'read-error' | 'write-error'

export interface StoredState {
  readonly state: AppState
  readonly status: StorageStatus
  readonly message: string | null
}

const browserStorage: StorageProvider = () => window.localStorage

export function loadState(getStorage: StorageProvider = browserStorage): StoredState {
  let raw: string | null
  try {
    raw = getStorage().getItem(STORAGE_KEY)
  } catch {
    return {
      state: createInitialState(), status: 'read-error',
      message: 'Browser storage could not be read. You can work in this tab, but changes cannot be saved. Enable storage and reload to try again.',
    }
  }
  if (raw === null) return { state: createInitialState(), status: 'ready', message: null }
  try {
    const value: unknown = JSON.parse(raw)
    if (isAppState(value)) return { state: value, status: 'ready', message: null }
  } catch {
    // Both malformed JSON and invalid shapes use the same safe recovery path.
  }
  return {
    state: createInitialState(), status: 'invalid',
    message: 'Saved data is invalid or uses an unsupported version. Your original saved value has been kept. You can work in this tab, or replace it with your current workspace to enable saving.',
  }
}

export function saveState(state: AppState, getStorage: StorageProvider = browserStorage): StoredState {
  if (!isAppState(state)) {
    return { state, status: 'write-error', message: 'The current workspace could not be validated. Changes are only in this tab; the previous saved data has been kept.' }
  }
  try {
    getStorage().setItem(STORAGE_KEY, JSON.stringify(state))
    return { state, status: 'ready', message: null }
  } catch {
    return { state, status: 'write-error', message: 'Changes could not be saved. Browser storage may be full or unavailable. Your changes remain in this tab; free some space or allow storage, then retry saving before closing or reloading.' }
  }
}

/** Never overwrite unreadable or corrupt storage as a side effect of editing. */
export function updateStoredState(previous: StoredState, state: AppState, getStorage: StorageProvider = browserStorage): StoredState {
  if (previous.status === 'invalid' || previous.status === 'read-error') return { ...previous, state }
  return saveState(state, getStorage)
}
