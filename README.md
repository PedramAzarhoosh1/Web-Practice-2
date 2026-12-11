# Leitner flashcards

A React + TypeScript practice project for a browser-only Leitner flashcard app. See [PRD.md](PRD.md) for acceptance criteria and [AGENTS.md](AGENTS.md) for development rules.

## Current milestone
Completed through PDF section 3.1: create, view, rename and delete decks; create, view, edit and delete regular flashcards. Decks display total and due counts. Forms validate content and deletion requires confirmation.

Data is currently held in React state and is lost on reload. LocalStorage is the next milestone (section 3.2). Study sessions, scheduling transitions, cloze authoring and bonus features are not implemented yet.

## Run locally
Use Node.js 22.12 or newer and pnpm 11.25.0 (the versions used for verification are recorded below).

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Vite, normally http://localhost:5173. Stop the server with Ctrl+C.

## Commands
| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start Vite with hot reload |
| `pnpm typecheck` | Check strict TypeScript without generating files |
| `pnpm test` | Run domain tests once with Vitest |
| `pnpm build` | Typecheck, then bundle production files into `dist/` |
| `pnpm preview` | Serve the built `dist/` locally for review |

The 22 domain tests cover initial state, new cards, blank and duplicate names, missing records, card validation, progress-preserving edits, cascade deletion, unrelated-data preservation and the exact due-time boundary. These tests run without React or a browser.

## Structure
```text
src/
  domain/
    models.ts    Deck, card, cloze note, session, settings and app-state types
    create.ts    Initial-state and new-card factories
    create.test.ts  Tests for initial-state and scheduling defaults
    management.ts  Pure deck/card operations, validation and due counts
    management.test.ts  Management regression tests
  components/
    DeckForm.tsx   Create/rename deck form
    CardForm.tsx   Create/edit regular-card form
    DeckDetail.tsx  Deck cards and card actions
  main.tsx       React entry point with StrictMode
  App.tsx        Shared application state, deck list and deck navigation
  styles.css     Base styles and responsive layout
index.html       Browser entry point
vite.config.ts   React plugin and Node-based domain test configuration
tsconfig.json    Strict TypeScript settings
```

Domain logic stays independent of React. No routing, storage or global state library is needed at this milestone.

## Review section 3.1
1. Create a deck named `Biology`. Try a blank name and ` biology `; both should be rejected (duplicates ignore case and surrounding whitespace).
2. Rename the deck. Cancel an edit and confirm that the original name stays unchanged.
3. Open the deck by selecting its name. Add two cards; blank or whitespace-only questions/answers should be rejected.
4. Edit a card and verify the displayed content changes. It remains in box 1 and keeps its review time. Tests also cover preserving an advanced box.
5. Cancel card deletion, then confirm it. Return to All decks and check that total and due counts reflect the remaining card.
6. Cancel deck deletion and verify it remains. Confirm deletion and verify it disappears along with its cards.
7. Check the forms and list on a narrow/mobile viewport. Reload only after reviewing: reload intentionally clears data until section 3.2.

Management uses immutable state changes with validation in the domain layer. New records receive UUIDs in the UI. Deck deletion removes related cards, notes and its session atomically. Card deletion clears a session referencing that card to avoid dangling references; session UI is a later milestone. Cloze cards must eventually be edited through their source note, so the regular-card operations reject them.

Verification performed for section 3.1: strict TypeScript and production build; all 22 domain tests; browser checks for creation, rename/edit, blank fields, duplicate names, due counts, cancellation/confirmation of card and deck deletion; and mobile deck/form layouts at a 375px viewport without horizontal overflow. The unfinished-session cascade is tested at the domain level because sessions cannot yet be created in the UI.

## Data model decisions
- `BoxNumber` accepts only 1 through 5. Timestamps are numbers in milliseconds since the Unix epoch, avoiding Date object conversion when using JSON.
- Cards refer to decks by ID. Regular and cloze cards form a discriminated union using `kind`; only cloze cards carry note/blank references.
- Cloze notes keep source text and ordered blank identities. Each generated cloze card owns its box and review time. Blank reconciliation is a later milestone; stable blank IDs allow edits without using array positions as identity.
- Sessions distinguish active question/answer states from completed results. An active session has a current card and an ordered remaining queue. Completed sessions have an end time and reason. Answers retain before/after progress; statistics are derived from these records instead of stored as duplicate counters.
- Settings default to normal review and day-based intervals. A session snapshots its mode and interval unit. Timer deadlines and undo/redo history will stay in runtime state so reload can reset them as required.
- One versioned `AppState` document holds decks, cards, notes, settings and a single session slot. This prepares for consistent storage of card/session updates; persistence is not implemented yet.
- Types do not validate external JSON, ID uniqueness, references, nonempty content or timestamps. Runtime validation will be added before storage/import. Factories currently accept already validated input; the caller will supply unique IDs and the current time.

## Dependencies
- React and React DOM render the interface.
- Vite and its React plugin provide the development server and production bundling.
- TypeScript and the React/Node type packages provide static checking for source and tooling.
- Vitest will test scheduling, validation and session transitions independently of the browser UI.

The setup follows [Vite's official guide](https://vite.dev/guide/). Dependency versions are recorded in package.json and pnpm-lock.yaml; dependencies and build output are ignored by Git.

## Verification environment
Node.js 26.7.0 and pnpm 11.25.0.
