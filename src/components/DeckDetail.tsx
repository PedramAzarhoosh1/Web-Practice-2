import { useState } from 'react'
import { addCard, deckCounts, editCard, removeCard } from '../domain/management'
import type { ChangeResult } from '../domain/management'
import type { AppState, Deck, RegularCard } from '../domain/models'
import CardForm from './CardForm'
import { isDue } from '../domain/scheduling'

interface Props {
  state: AppState
  deck: Deck
  onChange: (result: ChangeResult) => string | null
  onBack: () => void
}

export default function DeckDetail({ state, deck, onChange, onBack }: Props) {
  const [editor, setEditor] = useState<RegularCard | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const now = Date.now()
  const counts = deckCounts(state, deck.id, now)
  const cards = state.cards.filter(card => card.deckId === deck.id)
  return (
    <section aria-labelledby="deck-title">
      <button className="secondary back" onClick={onBack}>← All decks</button>
      <div className="section-heading">
        <div>
          <p className="eyebrow">Your deck</p>
          <h1 id="deck-title" dir="auto">{deck.name}</h1>
          <p className="muted">{counts.total} {counts.total === 1 ? 'card' : 'cards'} · {counts.due} due</p>
        </div>
        {editor === null && <button onClick={() => setEditor('new')}>Add flashcard</button>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {editor !== null && (
        <CardForm key={editor === 'new' ? 'new' : editor.id}
          card={editor === 'new' ? null : editor} onCancel={() => setEditor(null)}
          onSave={content => {
            const result = editor === 'new'
              ? addCard(state, crypto.randomUUID(), deck.id, content, Date.now())
              : editCard(state, editor.id, content)
            const saveError = onChange(result)
            if (!saveError) setEditor(null)
            return saveError
          }} />
      )}
      {cards.length === 0 ? (
        <div className="empty-state"><h2>Your first card starts here</h2><p>Add a question and answer to begin building this deck.</p></div>
      ) : (
        <ul className="card-list">
          {cards.map(card => (
            <li className="panel flashcard" key={card.id}>
              <div className="card-meta"><span>Box {card.box}</span><span>{isDue(card, now) ? 'Due now' : `Next review: ${new Date(card.nextReviewAt).toLocaleString()}`}</span></div>
              <h2 dir="auto">{card.question}</h2>
              <p className="answer-label">Answer</p><p className="card-answer" dir="auto">{card.answer}</p>
              {card.kind === 'regular' && <div className="actions">
                <button className="secondary" onClick={() => { setError(null); setEditor(card) }} aria-label={`Edit card: ${card.question}`}>Edit</button>
                <button className="danger" onClick={() => {
                  if (!window.confirm('Delete this flashcard? This cannot be undone.')) return
                  const deleteError = onChange(removeCard(state, card.id))
                  setError(deleteError)
                  if (!deleteError && editor !== null && editor !== 'new' && editor.id === card.id) setEditor(null)
                }} aria-label={`Delete card: ${card.question}`}>Delete</button>
              </div>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
