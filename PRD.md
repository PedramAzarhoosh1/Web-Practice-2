# Leitner flashcard app

## Purpose
Build a React + TypeScript app for a learner to create flashcards and review them using five Leitner boxes. All data stays in the browser in LocalStorage. The app has no backend or account system.

## Pages
- Decks: create, view, rename and delete decks; show total and due card counts.
- Deck cards: create, view, edit and delete regular cards and cloze notes.
- Study: start or resume a session and view its results.
- All cards: search question and answer text and filter by due status.
- Settings: choose day-based scheduling or minute-based testing and import/export JSON.

## Acceptance criteria
### Decks and cards
- Deck names are trimmed, nonempty and unique. Card questions and answers cannot be blank.
- Deleting a deck requires confirmation and removes its cards and any unfinished session belonging to it.
- New cards start in box 1 and are immediately due. Each card has a unique ID, deck ID, question, answer, box and next review time.

### Storage and transfer
- Decks, cards, review progress, settings and the one unfinished study session survive reload and browser closure.
- Missing storage starts an empty app. Malformed JSON and structurally invalid data do not crash the app; storage failures have a clear message.
- JSON export includes decks and cards. Import validates the complete file, including IDs, references, boxes and timestamps, before changing current data. Invalid files leave existing data untouched.
- Initial import behavior is replacement after explicit confirmation; canceling leaves current data untouched.

### Scheduling
- Scheduling is implemented independently of React components.
- Correct answers advance one box, capped at 5. Incorrect answers return to box 1.
- The destination box determines the next interval: 1, 2, 4, 8 or 16 days. Testing mode uses the same numbers in minutes. Changing mode affects future answers, without rewriting existing due times.
- A transition table and tests cover both answers from all five boxes, including exact due-time boundaries.

### Study sessions
- Start with a snapshot of a deck's due cards, ordered by next review time, oldest first. A card is due when its review time is at or before now.
- Show the question before revealing the answer; grading is available only after reveal.
- Each grade updates the card and session together and advances exactly once.
- With no due cards, do not start a session; show the next review time if one exists.
- Only one unfinished session exists. Reload resumes the current card and keeps previously recorded answers. Early completion leaves unanswered cards unchanged.
- Results show correct and incorrect counts, success percentage, duration and the number of cards whose box changed. Timed results also show timeout count. Zero-answer results remain valid.

### Timed mode
- Each card has 15 seconds from question display through grading, with a visual warning in the final five seconds.
- Expiry records one incorrect answer and advances once. Revealing the answer does not reset the timer.
- Background tabs do not extend the deadline. Rapid clicks and timeout/click races cannot record duplicate answers.
- Reload preserves progress but starts a fresh timer for the current card.

### Search and interface
- Case-insensitive search matches question or answer text. Search and due/not-due/all filters work together without modifying original data.
- All pages are navigable and usable on mobile and desktop, with labeled controls and appropriate empty, error and loading states.
- Use a small CSS-variable palette and consistent spacing and typography. Study emphasizes the card. Any motion respects prefers-reduced-motion and does not delay answering.

### Cloze cards (required)
- A note such as `The [[Earth]] orbits the [[Sun]].` generates one independently scheduled card per blank. Each card hides only its own blank and reveals it in the answer.
- Editing a note creates cards for added blanks and removes cards for deleted blanks while preserving IDs, boxes and due times of unchanged blanks, including blanks shifted by an earlier insertion.
- Reject missing, empty, unmatched or malformed blank markers. Repeated blank text is handled deterministically and tested.

### Bonus scope
- Normal sessions support undo/redo of the last grade, restoring both card state and session statistics. A new grade after undo clears redo. History clears on reload or session end and is disabled in timed mode.
- A separate written practice quiz accepts typed answers, compares after trimming surrounding whitespace, shows feedback and the correct answer, and ends with totals and details of mistakes. It never changes card boxes or due times.

## Implementation and delivery order
1. Commit planning documents before application code.
2. Set up Vite, React, TypeScript and pnpm; define data models.
3. Implement deck/card management, storage validation and scheduling.
4. Implement normal sessions, recovery, timed mode and results.
5. Add search/filter, JSON transfer and responsive UI.
6. Add cloze cards, then undo/redo and written practice.
7. Complete the assignment's manual checks, typecheck and production build.

Deliver source, shared configuration, package manifest and lockfile in Git, with clear commits that reflect real development. Include a README and a PDF report of at most five pages explaining data structures, logic/UI separation, dependency choices and the actual agent collaboration, including real mistakes and their fixes.

## Out of scope
Accounts, servers, cloud sync, collaboration, AI-generated card content and animation libraries without a concrete need. No claims of completed checks or full marks without evidence.
