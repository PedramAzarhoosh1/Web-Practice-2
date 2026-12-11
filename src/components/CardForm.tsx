import { useId, useState } from 'react'
import type { CardContent } from '../domain/management'
import type { RegularCard } from '../domain/models'

interface Props {
  card: RegularCard | null
  onSave: (content: CardContent) => string | null
  onCancel: () => void
}

export default function CardForm({ card, onSave, onCancel }: Props) {
  const [question, setQuestion] = useState(card?.question ?? '')
  const [answer, setAnswer] = useState(card?.answer ?? '')
  const [error, setError] = useState<string | null>(null)
  const id = useId()
  return (
    <form className="panel form" noValidate onSubmit={event => {
      event.preventDefault()
      setError(onSave({ question, answer }))
    }}>
      <h2>{card ? 'Edit flashcard' : 'Add a flashcard'}</h2>
      <label htmlFor={`${id}-question`}>Question</label>
      <textarea id={`${id}-question`} dir="auto" value={question} autoFocus required rows={3}
        aria-invalid={error !== null && !question.trim()}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={event => { setQuestion(event.target.value); setError(null) }} />
      <label htmlFor={`${id}-answer`}>Answer</label>
      <textarea id={`${id}-answer`} dir="auto" value={answer} required rows={3}
        aria-invalid={error !== null && !answer.trim()}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={event => { setAnswer(event.target.value); setError(null) }} />
      {error && <p className="error" id={`${id}-error`} role="alert">{error}</p>}
      <div className="actions">
        <button type="submit">{card ? 'Save card' : 'Add card'}</button>
        <button className="secondary" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
