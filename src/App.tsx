import { useEffect, useState } from 'react'
import DeckDetail from './components/DeckDetail'
import DeckForm from './components/DeckForm'
import SettingsPage from './components/SettingsPage'
import StudyPage from './components/StudyPage'
import AllCardsPage from './components/AllCardsPage'
import { addDeck, deckCounts, removeDeck, renameDeck } from './domain/management'
import type { Deck, Theme } from './domain/models'
import { setIntervalUnit } from './domain/scheduling'
import { endStudySession, gradeStudyCard, revealAnswer, startStudySession } from './domain/sessions'
import { useWorkspace } from './hooks/useWorkspace'
import { useNow } from './hooks/useNow'
import { useTimedSession } from './hooks/useTimedSession'

export default function App() {
  const { stored, applyChange, dispatch, retrySave } = useWorkspace()
  const state = stored.state
  const [systemTheme] = useState<Theme>(() => window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  const theme = state.settings.theme ?? systemTheme
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  const now = useNow()
  const [page, setPage] = useState<'decks' | 'settings' | 'study' | 'cards'>(() => state.session ? 'study' : 'decks')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editor, setEditor] = useState<Deck | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [studyError, setStudyError] = useState<string | null>(null)
  const selectedDeck = state.decks.find(deck => deck.id === selectedId)
  const timed = useTimedSession(state.session, timer => {
    dispatch(current => gradeStudyCard(current, timer.sessionId, timer.cardId, 'timeout', Date.now(), timer))
  })

  function openStudy(deckId: string) {
    setStudyError(state.session?.status === 'active' && state.session.deckId === deckId
      ? null
      : dispatch(current => startStudySession(current, deckId, crypto.randomUUID(), Date.now())))
    setPage('study')
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <p className="brand">Leitner</p>
        <button className="secondary" aria-label="Dark theme" aria-pressed={theme === 'dark'} onClick={() => {
          dispatch(current => ({ ok: true, state: { ...current, settings: { ...current.settings, theme: theme === 'dark' ? 'light' : 'dark' } } }))
        }}>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</button>
      </header>
      <nav className="main-nav" aria-label="Main navigation">
        <button className="secondary" aria-current={page === 'decks' ? 'page' : undefined}
          onClick={() => { setPage('decks'); setSelectedId(null) }}>Decks</button>
        <button className="secondary" aria-current={page === 'settings' ? 'page' : undefined}
          onClick={() => setPage('settings')}>Settings</button>
        <button className="secondary" aria-current={page === 'cards' ? 'page' : undefined}
          onClick={() => setPage('cards')}>All cards</button>
        <button className="secondary" aria-current={page === 'study' ? 'page' : undefined}
          onClick={() => { setStudyError(null); setPage('study') }}>Study</button>
      </nav>
      {stored.status === 'ready' ? (
        <p className="storage-notice">Your workspace is saved automatically in this browser.</p>
      ) : (
        <div className="storage-warning" role="alert">
          <p>{stored.message}</p>
          {stored.status === 'write-error' && <button className="secondary" onClick={retrySave}>Retry saving</button>}
          {stored.status === 'invalid' && <button className="secondary" onClick={() => {
            if (window.confirm('Replace the invalid saved data with your current workspace? The original saved value will be overwritten.')) {
              retrySave()
            }
          }}>Replace invalid saved data</button>}
        </div>
      )}
      {page === 'cards' ? <AllCardsPage state={state} now={now} /> : page === 'study' ? (
        <StudyPage state={state} error={studyError} remainingSeconds={timed.remainingSeconds}
          onReveal={(sessionId, cardId) => setStudyError(dispatch(current => revealAnswer(current, sessionId, cardId, Date.now(), timed.deadlineFor(sessionId, cardId))))}
          onGrade={(sessionId, cardId, outcome) => setStudyError(dispatch(current => gradeStudyCard(current, sessionId, cardId, outcome, Date.now(), timed.deadlineFor(sessionId, cardId))))}
          onEnd={sessionId => setStudyError(dispatch(current => endStudySession(current, sessionId, Date.now(), current.session?.status === 'active' ? timed.deadlineFor(sessionId, current.session.currentCardId) : undefined)))}
          onBack={deckId => { setSelectedId(deckId); setPage('decks'); setStudyError(null) }} />
      ) : page === 'settings' ? (
        <SettingsPage intervalUnit={state.settings.intervalUnit} studyMode={state.settings.studyMode} state={state}
          onImport={imported => { dispatch(() => ({ ok: true, state: imported })); setSelectedId(null); setStudyError(null) }}
          onStudyModeChange={mode => { dispatch(current => ({ ok: true, state: { ...current, settings: { ...current.settings, studyMode: mode } } })) }}
          onIntervalUnitChange={unit => {
          dispatch(current => ({ ok: true, state: setIntervalUnit(current, unit) }))
        }} />
      ) : selectedDeck ? (
        <DeckDetail key={selectedDeck.id} state={state} deck={selectedDeck} now={now} onChange={applyChange}
          onBack={() => setSelectedId(null)} onStudy={() => openStudy(selectedDeck.id)}
          onResumeStudy={() => { setStudyError(null); setPage('study') }} />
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
                const counts = deckCounts(state, deck.id, now)
                return (
                  <li className="panel deck" key={deck.id}>
                    <h2 dir="auto"><button className="deck-link" onClick={() => { setEditor(null); setError(null); setSelectedId(deck.id) }}>{deck.name}</button></h2>
                    <p className="muted">{counts.total} {counts.total === 1 ? 'card' : 'cards'} <span className="due-badge">{counts.due} due</span></p>
                    <div className="actions">
                      <button className="secondary" aria-label={`Rename deck: ${deck.name}`} onClick={() => { setError(null); setEditor(deck) }}>Rename</button>
                      <button className="danger" aria-label={`Delete deck: ${deck.name}`} onClick={() => {
                        if (!window.confirm(`Delete “${deck.name}” and all its cards? Its study session and results will also be removed. This cannot be undone.`)) return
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
