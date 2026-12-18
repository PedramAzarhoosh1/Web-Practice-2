import { describe, expect, it } from 'vitest'
import { createRegularCard } from './create'
import { filterCards } from './cardSearch'

const now = 1_800_000_000_000
const cards = [
  createRegularCard({ id: 'a', deckId: 'd', question: 'Planet EARTH', answer: 'Blue world' }, now),
  createRegularCard({ id: 'b', deckId: 'd', question: 'Mars', answer: 'RED planet' }, now + 1),
  createRegularCard({ id: 'c', deckId: 'd', question: 'Ocean', answer: 'Blue water' }, now + 2),
]

describe('combined search and due filters', () => {
  it('searches questions and answers without case sensitivity and trims the query', () => {
    expect(filterCards(cards, '  blue ', 'all', now).map(card => card.id)).toEqual(['a', 'c'])
    expect(filterCards(cards, 'RED', 'all', now).map(card => card.id)).toEqual(['b'])
  })
  it('combines query with due status at the exact boundary', () => {
    expect(filterCards(cards, 'blue', 'due', now).map(card => card.id)).toEqual(['a'])
    expect(filterCards(cards, 'blue', 'later', now).map(card => card.id)).toEqual(['c'])
  })
  it('never mutates or replaces the source collection', () => {
    const before = cards.map(card => card.id)
    filterCards(cards, 'mars', 'due', now)
    expect(cards.map(card => card.id)).toEqual(before)
    expect(filterCards(cards, '', 'all', now)).toHaveLength(3)
  })
})
