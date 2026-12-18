import type { Flashcard } from './models'
import { isDue } from './scheduling'

export type DueFilter = 'all' | 'due' | 'later'

export function filterCards(cards: readonly Flashcard[], query: string, filter: DueFilter, now: number): Flashcard[] {
  const term = query.trim().toLocaleLowerCase()
  return cards.filter(card => {
    const matchesText = !term || card.question.toLocaleLowerCase().includes(term) || card.answer.toLocaleLowerCase().includes(term)
    const due = isDue(card, now)
    return matchesText && (filter === 'all' || (filter === 'due' ? due : !due))
  })
}
