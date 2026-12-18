import { expect, it } from 'vitest'
import { createRegularCard } from './create'
import { gradeWrittenAnswer, summarizePractice } from './writtenPractice'

it('trims surrounding whitespace, keeps the typed mistake and never changes card progress', () => {
  const card = Object.freeze(createRegularCard({ id: 'card', deckId: 'deck', question: 'Capital of France?', answer: 'Paris' }, 100))
  const correct = gradeWrittenAnswer(card, '  Paris\t')
  const mistake = gradeWrittenAnswer(card, ' London ')
  expect(correct.correct).toBe(true)
  expect(gradeWrittenAnswer(card, 'paris').correct).toBe(false)
  expect(summarizePractice([correct, mistake])).toEqual({
    correct: 1, incorrect: 1, mistakes: [{ prompt: card, typed: ' London ', correct: false }],
  })
  expect(card).toMatchObject({ box: 1, nextReviewAt: 100 })
})
