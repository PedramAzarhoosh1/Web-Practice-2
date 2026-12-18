import type { Flashcard } from './models'

export type PracticePrompt = Pick<Flashcard, 'id' | 'question' | 'answer'>

export interface PracticeAnswer {
  prompt: PracticePrompt
  typed: string
  correct: boolean
}

export function gradeWrittenAnswer(prompt: PracticePrompt, typed: string): PracticeAnswer {
  return { prompt, typed, correct: typed.trim() === prompt.answer.trim() }
}

export function summarizePractice(answers: readonly PracticeAnswer[]) {
  const mistakes = answers.filter(answer => !answer.correct)
  return { correct: answers.length - mistakes.length, incorrect: mistakes.length, mistakes }
}
