import { useState } from 'react'
import type { AppState } from '../domain/models'
import { filterCards } from '../domain/cardSearch'
import type { DueFilter } from '../domain/cardSearch'
import { isDue } from '../domain/scheduling'

interface Props { state: AppState; now: number }

export default function AllCardsPage({ state, now }: Props) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<DueFilter>('all')
  const cards = filterCards(state.cards, query, filter, now)
  return <section aria-labelledby="all-cards-title">
    <div className="section-heading"><div><p className="eyebrow">Browse your learning</p><h1 id="all-cards-title">All cards</h1></div></div>
    <div className="panel card-controls">
      <label htmlFor="card-search">Search questions and answers</label>
      <input id="card-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search cards" />
      <label htmlFor="due-filter">Review status</label>
      <select id="due-filter" value={filter} onChange={event => setFilter(event.target.value === 'due' ? 'due' : event.target.value === 'later' ? 'later' : 'all')}>
        <option value="all">All</option><option value="due">Due</option><option value="later">Not due</option>
      </select>
    </div>
    <p className="muted" aria-live="polite">{cards.length} {cards.length === 1 ? 'card' : 'cards'} shown</p>
    {cards.length === 0 ? <div className="empty-state"><h2>No matching cards</h2><p>Change your search or filter, or add cards to a deck.</p></div> :
      <ul className="card-list">{cards.map(card => <li className="panel flashcard" key={card.id}>
        <div className="card-meta"><span>{state.decks.find(deck => deck.id === card.deckId)?.name} · Box {card.box}</span><span>{isDue(card, now) ? 'Due now' : `Next review: ${new Date(card.nextReviewAt).toLocaleString()}`}</span></div>
        <h2 dir="auto">{card.question}</h2><p className="answer-label">Answer</p><p className="card-answer" dir="auto">{card.answer}</p>
      </li>)}</ul>}
  </section>
}
