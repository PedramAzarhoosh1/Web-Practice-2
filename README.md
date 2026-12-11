# Leitner flashcards

A React + TypeScript practice project for a browser-only Leitner flashcard app. See [PRD.md](PRD.md) for acceptance criteria and [AGENTS.md](AGENTS.md) for development rules.

## Current milestone
Project setup only: the app renders a responsive starter page. Decks, cards, persistence, review sessions and bonus features are not implemented yet.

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

There are no domain tests at this milestone. `pnpm test` deliberately reports no test files and exits unsuccessfully until meaningful tests are added with the domain logic. This is not a passing test suite.

## Structure
```text
src/
  main.tsx       React entry point with StrictMode
  App.tsx        Starter page
  styles.css     Base styles and responsive layout
index.html       Browser entry point
vite.config.ts   React plugin and Node-based domain test configuration
tsconfig.json    Strict TypeScript settings
```

Domain models and pure logic will be added in the next milestones before feature UI. No routing, storage or global state library is needed for this setup.

## Dependencies
- React and React DOM render the interface.
- Vite and its React plugin provide the development server and production bundling.
- TypeScript and the React/Node type packages provide static checking for source and tooling.
- Vitest will test scheduling, validation and session transitions independently of the browser UI.

The setup follows [Vite's official guide](https://vite.dev/guide/). Dependency versions are recorded in package.json and pnpm-lock.yaml; dependencies and build output are ignored by Git.

## Verification environment
Node.js 26.7.0 and pnpm 11.25.0.
