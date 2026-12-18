import { useId, useState } from 'react'

interface Props {
  initialText?: string
  onSave: (text: string) => string | null
  onCancel: () => void
}

export default function ClozeForm({ initialText, onSave, onCancel }: Props) {
  const id = useId()
  const [text, setText] = useState(initialText ?? '')
  const [error, setError] = useState<string | null>(null)
  return <form className="panel form" onSubmit={event => {
    event.preventDefault()
    setError(onSave(text))
  }}>
    <h2>{initialText === undefined ? 'Add cloze note' : 'Edit cloze note'}</h2>
    <label htmlFor={id}>Note text</label>
    <p id={`${id}-help`} className="muted">Put each answer in double brackets, such as [[Paris]] is the capital of [[France]]. Each blank becomes a card.</p>
    <textarea id={id} dir="auto" rows={4} value={text} onChange={event => setText(event.target.value)} aria-describedby={`${id}-help`} />
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions"><button type="submit">Save note</button><button type="button" className="secondary" onClick={onCancel}>Cancel</button></div>
  </form>
}
