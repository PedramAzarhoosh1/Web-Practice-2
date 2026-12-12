import { describe, expect, it } from 'vitest'
import { createInitialState, createRegularCard } from '../domain/create'
import type { AppState } from '../domain/models'
import { loadState, saveState, STORAGE_KEY, updateStoredState } from './localState'
import type { StateStorage } from './localState'

const now = 1_800_000_000_000

function workspace(): AppState {
  return {
    ...createInitialState(),
    decks: [{ id: 'deck', name: 'Biology' }],
    cards: [
      { ...createRegularCard({ id: 'current', deckId: 'deck', question: 'Q', answer: 'A' }, now), box: 4 },
      createRegularCard({ id: 'answered', deckId: 'deck', question: 'Q2', answer: 'A2' }, now + 120_000),
    ],
    settings: { intervalUnit: 'minutes', studyMode: 'timed' },
    session: {
      id: 'session', deckId: 'deck', mode: 'timed', intervalUnit: 'minutes', startedAt: now - 60_000,
      status: 'active', phase: 'answer', currentCardId: 'current', remainingCardIds: [],
      answers: [{ cardId: 'answered', outcome: 'timeout', answeredAt: now - 1,
        before: { box: 3, nextReviewAt: now - 100_000 }, after: { box: 1, nextReviewAt: now + 120_000 } }],
    },
  }
}

function memoryStorage(initial?: string) {
  const values = new Map<string, string>()
  if (initial !== undefined) values.set(STORAGE_KEY, initial)
  const storage: StateStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value) },
  }
  return { storage, values }
}

describe('saved workspace loading', () => {
  it('restores a saved dark theme without changing the workspace data', () => {
    const state: AppState = { ...workspace(), settings: { ...workspace().settings, theme: 'dark' } }
    const { storage } = memoryStorage()
    expect(saveState(state, () => storage).status).toBe('ready')
    expect(loadState(() => storage).state).toEqual(state)
  })
  it('starts empty when storage is missing, without writing on load', () => {
    const { storage, values } = memoryStorage()
    expect(loadState(() => storage)).toEqual({ state: createInitialState(), status: 'ready', message: null })
    expect(values.size).toBe(0)
  })

  it('restores all card progress, settings and the exact unfinished session', () => {
    const state = workspace()
    const { storage } = memoryStorage()
    expect(saveState(state, () => storage).status).toBe('ready')
    expect(loadState(() => storage)).toEqual({ state, status: 'ready', message: null })
  })

  it.each(['{', '', 'null', '[]', 'true', '"text"', '{}', '{"schemaVersion":2}'])('recovers safely from invalid data: %j', raw => {
    const { storage, values } = memoryStorage(raw)
    const loaded = loadState(() => storage)
    expect(loaded.status).toBe('invalid')
    expect(loaded.state).toEqual(createInitialState())
    expect(loaded.message).toBeTruthy()
    expect(values.get(STORAGE_KEY)).toBe(raw)
  })

  it('rejects a card missing its box and keeps the original saved JSON', () => {
    const state = workspace()
    const raw = JSON.stringify({ ...state, cards: state.cards.map(card => ({ ...card, box: undefined })) })
    const { storage, values } = memoryStorage(raw)
    expect(loadState(() => storage).status).toBe('invalid')
    expect(values.get(STORAGE_KEY)).toBe(raw)
  })

  it('does not overwrite invalid storage when the fallback workspace is edited', () => {
    const { storage, values } = memoryStorage('{')
    const initial = loadState(() => storage)
    const updated = updateStoredState(initial, workspace(), () => storage)
    expect(updated.status).toBe('invalid')
    expect(updated.state).toEqual(workspace())
    expect(values.get(STORAGE_KEY)).toBe('{')
    // The UI obtains explicit confirmation before this replacement operation.
    expect(saveState(updated.state, () => storage).status).toBe('ready')
    expect(loadState(() => storage).state).toEqual(workspace())
  })

  it('handles a denied storage accessor and never writes after a failed read', () => {
    const initial = loadState(() => { throw new Error('SecurityError') })
    expect(initial.status).toBe('read-error')
    const { storage, values } = memoryStorage('preserve me')
    const updated = updateStoredState(initial, workspace(), () => storage)
    expect(updated.state).toEqual(workspace())
    expect(updated.status).toBe('read-error')
    expect(values.get(STORAGE_KEY)).toBe('preserve me')
  })

  it('handles getItem failing independently of the storage accessor', () => {
    const storage: StateStorage = {
      getItem: () => { throw new Error('Read blocked') },
      setItem: () => { throw new Error('Must not write') },
    }
    expect(loadState(() => storage).status).toBe('read-error')
  })
})

describe('automatic saves', () => {
  it('writes the whole state together and restores edits/deletions on the next load', () => {
    const { storage } = memoryStorage(JSON.stringify(workspace()))
    const initial = loadState(() => storage)
    const edited = { ...workspace(), decks: [{ id: 'deck', name: 'Science' }] }
    expect(updateStoredState(initial, edited, () => storage).status).toBe('ready')
    expect(loadState(() => storage).state.decks).toEqual(edited.decks)
    const empty = createInitialState()
    expect(updateStoredState(initial, empty, () => storage).status).toBe('ready')
    expect(loadState(() => storage).state).toEqual(empty)
  })

  it('retains the in-memory edit and previous saved value when quota is exceeded, then retries', () => {
    const { storage, values } = memoryStorage(JSON.stringify(workspace()))
    const before = values.get(STORAGE_KEY)
    const fullStorage: StateStorage = {
      getItem: key => storage.getItem(key),
      setItem: () => { throw new Error('QuotaExceededError') },
    }
    const next = createInitialState()
    const failed = updateStoredState(loadState(() => storage), next, () => fullStorage)
    expect(failed.status).toBe('write-error')
    expect(failed.state).toBe(next)
    expect(failed.message).toBeTruthy()
    expect(values.get(STORAGE_KEY)).toBe(before)
    expect(saveState(failed.state, () => storage).status).toBe('ready')
    expect(loadState(() => storage).state).toEqual(next)
  })

  it('handles a storage accessor failing during a save', () => {
    expect(saveState(workspace(), () => { throw new Error('SecurityError') }).status).toBe('write-error')
  })

  it('rejects invalid application state without changing saved data', () => {
    const { storage, values } = memoryStorage('keep')
    const invalid: AppState = { ...workspace(), decks: [] }
    expect(saveState(invalid, () => storage).status).toBe('write-error')
    expect(values.get(STORAGE_KEY)).toBe('keep')
  })
})
