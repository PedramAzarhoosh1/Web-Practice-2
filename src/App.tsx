import { useState } from 'react'
import DeckDetail from './components/DeckDetail'
import DeckForm from './components/DeckForm'
import { createInitialState } from './domain/create'
import { addDeck, deckCounts, removeDeck, renameDeck } from './domain/management'
import type { ChangeResult } from './domain/management'
import type { Deck } from './domain/models'

export default function App() {
  const [state, setState] = useState(createInitialState)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editor, setEditor] = useState<Deck | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const selectedDeck = state.decks.find(deck => deck.id === selectedId)

  function applyChange(result: ChangeResult): string | null {
    if (!result.ok) return result.error
    setState(result.state)
    return null
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <p className="brand">Leitner</p>
        <span className="status">Your learning workspace</span>
      </header>
      <p className="milestone-notice">Practice preview: changes stay in this tab until you reload. Saving to your browser comes in the next step.</p>
      {selectedDeck ? (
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
