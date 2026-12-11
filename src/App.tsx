export default function App() {
  return (
    <main className="app-shell">
      <header className="app-header">
        <p className="brand">Leitner</p>
        <span className="status">Project setup</span>
      </header>
      <section className="welcome" aria-labelledby="welcome-title">
        <p className="eyebrow">A little practice, every day</p>
        <h1 id="welcome-title">Make room for what you learn.</h1>
        <p>
          Your flashcard workspace starts here. Next, we’ll add decks, cards and
          a review schedule that grows with you.
        </p>
        <div className="empty-state">
          <h2>A fresh start</h2>
          <p>Deck creation will be available in the next implementation steps.</p>
        </div>
      </section>
    </main>
  )
}
