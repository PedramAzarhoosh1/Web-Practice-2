import { useState } from 'react'
import { addCard, deckCounts, editCard, removeCard } from '../domain/management'
import type { ChangeResult } from '../domain/management'
import type { AppState, ClozeNote, Deck, RegularCard } from '../domain/models'
import CardForm from './CardForm'
import ClozeForm from './ClozeForm'
import { removeClozeNote, saveClozeNote } from '../domain/cloze'
import { isDue } from '../domain/scheduling'
import { nextReviewTime } from '../domain/sessions'

interface Props {
  state: AppState
  deck: Deck
  onChange: (result: ChangeResult) => string | null
  onBack: () => void
  now: number
  onStudy: () => void
  onResumeStudy: () => void
  onPractice: () => void
}

export default function DeckDetail({ state, deck, onChange, onBack, now, onStudy, onResumeStudy, onPractice }: Props) {
  const [editor, setEditor] = useState<RegularCard | 'new' | null>(null)
  const [noteEditor, setNoteEditor] = useState<ClozeNote | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const counts = deckCounts(state, deck.id, now)
  const cards = state.cards.filter(card => card.deckId === deck.id)
  const notes = state.clozeNotes.filter(note => note.deckId === deck.id)
  const active = state.session?.status === 'active' ? state.session : null
  const nextReview = counts.due === 0 ? nextReviewTime(state.cards, deck.id) : null
  return (
    <section aria-labelledby="deck-title">
      <button className="secondary back" onClick={onBack}>← All decks</button>
      <div className="section-heading">
        <div>
          <p className="eyebrow">Your deck</p>
          <h1 id="deck-title" dir="auto">{deck.name}</h1>
          <p className="muted">{counts.total} {counts.total === 1 ? 'card' : 'cards'} · {counts.due} due</p>
        </div>
        {editor === null && noteEditor === null && <div className="actions">
          <button onClick={() => setEditor('new')}>Add flashcard</button>
          <button className="secondary" onClick={() => setNoteEditor('new')}>Add cloze note</button>
        </div>}
      </div>
      <div className="panel study-launch">
        {active?.deckId === deck.id ? (
          <><p className="muted">Your unfinished session is ready to continue.</p><button onClick={onStudy}>Resume study</button></>
        ) : active ? (
          <><p className="muted">Finish your current session before starting another deck.</p><button onClick={onResumeStudy}>Resume current session</button></>
        ) : (
          <><div className="actions">
            <button disabled={counts.due === 0} onClick={onStudy}>Start study</button>
            <button className="secondary" disabled={counts.total === 0} onClick={onPractice}>Written practice</button>
          </div>
            {counts.due === 0 && <p className="muted">{nextReview === null ? 'Add a card to start studying.' : `No cards due. Next review: ${new Date(nextReview).toLocaleString()}`}</p>}
          </>
        )}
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
      {noteEditor !== null && <ClozeForm key={noteEditor === 'new' ? 'new' : noteEditor.id}
        {...(noteEditor === 'new' ? {} : { initialText: noteEditor.text })}
        onCancel={() => setNoteEditor(null)}
        onSave={text => {
          const saveError = onChange(saveClozeNote(state, deck.id, noteEditor === 'new' ? null : noteEditor.id, text, Date.now(), () => crypto.randomUUID()))
          if (!saveError) setNoteEditor(null)
          return saveError
        }} />}
      {notes.length > 0 && <section aria-labelledby="cloze-notes-title">
        <h2 id="cloze-notes-title">Cloze notes</h2>
        <ul className="card-list">{notes.map(note => <li className="panel" key={note.id}>
          <p className="cloze-source" dir="auto">{note.text}</p>
          <div className="actions">
            <button className="secondary" onClick={() => { setError(null); setEditor(null); setNoteEditor(note) }}>Edit note</button>
            <button className="danger" onClick={() => {
              if (!window.confirm('Delete this note and its cards? A study session that includes these cards will also be cleared.')) return
              const deleteError = onChange(removeClozeNote(state, note.id))
              setError(deleteError)
              if (!deleteError && noteEditor !== 'new' && noteEditor?.id === note.id) setNoteEditor(null)
            }}>Delete note</button>
          </div>
        </li>)}</ul>
      </section>}
      {cards.length === 0 ? (
        <div className="empty-state"><h2>Your first card starts here</h2><p>Add a question and answer to begin building this deck.</p></div>
      ) : (
        <ul className="card-list">
          {cards.map(card => (
            <li className="panel flashcard" key={card.id}>
              <div className="card-meta"><span>{card.kind === 'cloze' && 'Cloze · '}Box {card.box}</span><span>{isDue(card, now) ? 'Due now' : `Next review: ${new Date(card.nextReviewAt).toLocaleString()}`}</span></div>
              <h2 dir="auto">{card.question}</h2>
              <p className="answer-label">Answer</p><p className="card-answer" dir="auto">{card.answer}</p>
              {card.kind === 'regular' && <div className="actions">
                <button className="secondary" onClick={() => { setError(null); setNoteEditor(null); setEditor(card) }} aria-label={`Edit card: ${card.question}`}>Edit</button>
                <button className="danger" onClick={() => {
                  if (!window.confirm('Delete this flashcard? Any study session that includes it will also be cleared. Other cards keep their recorded progress. This cannot be undone.')) return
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
