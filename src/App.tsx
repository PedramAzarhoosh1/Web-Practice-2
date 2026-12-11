import { useState } from 'react'
import DeckDetail from './components/DeckDetail'
import DeckForm from './components/DeckForm'
import SettingsPage from './components/SettingsPage'
import { addDeck, deckCounts, removeDeck, renameDeck } from './domain/management'
import type { ChangeResult } from './domain/management'
import type { Deck } from './domain/models'
import { loadState, saveState, updateStoredState } from './storage/localState'
import { setIntervalUnit } from './domain/scheduling'

export default function App() {
  const [stored, setStored] = useState(() => loadState())
  const state = stored.state
  const [page, setPage] = useState<'decks' | 'settings'>('decks')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editor, setEditor] = useState<Deck | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const selectedDeck = state.decks.find(deck => deck.id === selectedId)

  function applyChange(result: ChangeResult): string | null {
    if (!result.ok) return result.error
    setStored(updateStoredState(stored, result.state))
    return null
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <p className="brand">Leitner</p>
        <span className="status">Your learning workspace</span>
      </header>
      <nav className="main-nav" aria-label="Main navigation">
        <button className="secondary" aria-current={page === 'decks' ? 'page' : undefined}
          onClick={() => { setPage('decks'); setSelectedId(null) }}>Decks</button>
        <button className="secondary" aria-current={page === 'settings' ? 'page' : undefined}
          onClick={() => setPage('settings')}>Settings</button>
      </nav>
      {stored.status === 'ready' ? (
        <p className="storage-notice">Your workspace is saved automatically in this browser.</p>
      ) : (
        <div className="storage-warning" role="alert">
          <p>{stored.message}</p>
          {stored.status === 'write-error' && <button className="secondary" onClick={() => setStored(saveState(state))}>Retry saving</button>}
          {stored.status === 'invalid' && <button className="secondary" onClick={() => {
            if (window.confirm('Replace the invalid saved data with your current workspace? The original saved value will be overwritten.')) {
              setStored(saveState(state))
            }
          }}>Replace invalid saved data</button>}
        </div>
      )}
      {page === 'settings' ? (
        <SettingsPage intervalUnit={state.settings.intervalUnit} onIntervalUnitChange={unit => {
          setStored(updateStoredState(stored, setIntervalUnit(state, unit)))
        }} />
      ) : selectedDeck ? (
        <DeckDetail key={selectedDeck.id} state={state} deck={selectedDeck} onChange={applyChange} onBack={() => setSelectedId(null)} />
      ) : (
        <section aria-labelledby="decks-title">
          <div className="section-heading">
            <div><p className="eyebrow">A little practice, every day</p><h1 id="decks-title">Your decks</h1><p className="muted">Give each subject a place to grow.</p></div>
            {editor === null && <button onClick={() => setEditor('new')}>New deck</button>}
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          {editor !== null && <DeckForm key={editor === 'new' ? 'new' : editor.id}
            initialName={editor === 'new' ? '' : editor.name} editing={editor !== 'new'} onCancel={() => setEditor(null)}
            onSave={name => {
              const saveError = applyChange(editor === 'new' ? addDeck(state, crypto.randomUUID(), name) : renameDeck(state, editor.id, name))
              if (!saveError) setEditor(null)
              return saveError
            }} />}
          {state.decks.length === 0 ? (
            <div className="empty-state"><h2>A fresh start</h2><p>Create a deck, then add your first question and answer.</p></div>
          ) : (
            <ul className="deck-grid">
              {state.decks.map(deck => {
                const counts = deckCounts(state, deck.id, Date.now())
                return (
                  <li className="panel deck" key={deck.id}>
                    <h2 dir="auto"><button className="deck-link" onClick={() => { setEditor(null); setError(null); setSelectedId(deck.id) }}>{deck.name}</button></h2>
                    <p className="muted">{counts.total} {counts.total === 1 ? 'card' : 'cards'} <span className="due-badge">{counts.due} due</span></p>
                    <div className="actions">
                      <button className="secondary" aria-label={`Rename deck: ${deck.name}`} onClick={() => { setError(null); setEditor(deck) }}>Rename</button>
                      <button className="danger" aria-label={`Delete deck: ${deck.name}`} onClick={() => {
                        if (!window.confirm(`Delete “${deck.name}” and all its cards? Any unfinished study session for this deck will also be removed. This cannot be undone.`)) return
                        const deleteError = applyChange(removeDeck(state, deck.id))
                        setError(deleteError)
                        if (!deleteError && editor !== null && editor !== 'new' && editor.id === deck.id) setEditor(null)
                      }}>Delete</button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}
    </main>
  )
}
