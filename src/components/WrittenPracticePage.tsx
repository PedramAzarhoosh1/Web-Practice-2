import { useEffect, useRef, useState } from 'react'
import type { PracticeAnswer, PracticePrompt } from '../domain/writtenPractice'
import { gradeWrittenAnswer, summarizePractice } from '../domain/writtenPractice'

interface Props {
  deckName: string
  prompts: readonly PracticePrompt[]
  onBack: () => void
}

export default function WrittenPracticePage({ deckName, prompts, onBack }: Props) {
  const [answers, setAnswers] = useState<readonly PracticeAnswer[]>([])
  const [index, setIndex] = useState(0)
  const [typed, setTyped] = useState('')
  const prompt = prompts[index]
  const feedback = answers[index]
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [index])
  const summary = summarizePractice(answers)

  return <section className="study-page" aria-labelledby="practice-title">
    <p className="eyebrow" dir="auto">{deckName}</p>
    <h1 id="practice-title">Written practice</h1>
    <p className="muted">Practice any card without changing its box or review date.</p>
    {prompt ? <>
      <p className="muted">Card {index + 1} of {prompts.length}</p>
      <article className="panel study-card">
        <h2 className="study-question" dir="auto" ref={heading} tabIndex={-1}>{prompt.question}</h2>
        {feedback ? <>
          <div className="revealed-answer" role="status">
            <p><strong>{feedback.correct ? 'Correct' : 'Incorrect'}</strong></p>
            <p>Your answer: <bdi>{feedback.typed}</bdi></p>
            <p>Correct answer: <bdi>{prompt.answer}</bdi></p>
          </div>
          <button onClick={() => { setTyped(''); setIndex(index + 1) }}>{index + 1 === prompts.length ? 'See results' : 'Next card'}</button>
        </> : <form className="form" onSubmit={event => {
          event.preventDefault()
          if (!typed.trim()) return
          setAnswers(previous => previous.length === index ? [...previous, gradeWrittenAnswer(prompt, typed)] : previous)
        }}>
          <label htmlFor="practice-answer">Your answer</label>
          <textarea id="practice-answer" dir="auto" value={typed} onChange={event => setTyped(event.target.value)} rows={2} />
          <div className="actions"><button type="submit" disabled={!typed.trim()}>Check answer</button></div>
        </form>}
      </article>
    </> : <>
      <h2 ref={heading} tabIndex={-1}>Practice complete</h2>
      <dl className="results-grid">
        <div><dt>Correct</dt><dd>{summary.correct}</dd></div>
        <div><dt>Incorrect</dt><dd>{summary.incorrect}</dd></div>
      </dl>
      {summary.mistakes.length > 0 && <><h3>Review mistakes</h3>
        <ul className="card-list">{summary.mistakes.map(({ prompt, typed }) => <li className="panel" key={prompt.id}>
          <h4 dir="auto">{prompt.question}</h4>
          <p>Your answer: <bdi>{typed}</bdi></p>
          <p>Correct answer: <bdi>{prompt.answer}</bdi></p>
        </li>)}</ul>
      </>}
    </>}
    <div className="actions"><button className="secondary" onClick={onBack}>{prompt ? 'Exit practice' : 'Back to deck'}</button></div>
  </section>
}
