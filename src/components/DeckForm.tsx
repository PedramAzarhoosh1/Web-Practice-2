import { useId, useState } from 'react'

interface Props {
  initialName: string
  editing: boolean
  onSave: (name: string) => string | null
  onCancel: () => void
}

export default function DeckForm({ initialName, editing, onSave, onCancel }: Props) {
  const [name, setName] = useState(initialName)
  const [error, setError] = useState<string | null>(null)
  const id = useId()
  return (
    <form className="panel form" noValidate onSubmit={event => {
      event.preventDefault()
      setError(onSave(name))
    }}>
      <h2>{editing ? 'Rename deck' : 'Create a deck'}</h2>
      <label htmlFor={id}>Deck name</label>
      <input id={id} value={name} onChange={event => { setName(event.target.value); setError(null) }}
        autoFocus required aria-invalid={error !== null} aria-describedby={error ? `${id}-error` : undefined} />
      {error && <p className="error" id={`${id}-error`} role="alert">{error}</p>}
      <div className="actions">
        <button type="submit">{editing ? 'Save name' : 'Create deck'}</button>
        <button className="secondary" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
