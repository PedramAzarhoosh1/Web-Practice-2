# Leitner flashcards

A React + TypeScript practice project for a browser-only Leitner flashcard app. See [PRD.md](PRD.md) for acceptance criteria and [AGENTS.md](AGENTS.md) for development rules.

## Current milestone
Project setup and data models: the app renders a responsive starter page. Domain types and initial-state/new-card factories are defined, but deck/card management, persistence, review sessions and bonus features are not implemented yet.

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

Domain tests currently verify that new cards start in box 1 and are immediately due, and that initial state is empty with normal day-based settings. Feature behavior will receive tests as it is implemented.

## Structure
```text
src/
  domain/
    models.ts    Deck, card, cloze note, session, settings and app-state types
    create.ts    Initial-state and new-card factories
    create.test.ts  Tests for initial-state and scheduling defaults
  main.tsx       React entry point with StrictMode
  App.tsx        Starter page
  styles.css     Base styles and responsive layout
index.html       Browser entry point
vite.config.ts   React plugin and Node-based domain test configuration
tsconfig.json    Strict TypeScript settings
```

Domain logic stays independent of React. No routing, storage or global state library is needed at this milestone.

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
