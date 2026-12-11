# Leitner flashcards

A React + TypeScript practice project for a browser-only Leitner flashcard app. See [PRD.md](PRD.md) for acceptance criteria and [AGENTS.md](AGENTS.md) for development rules.

## Current milestone
Completed through PDF section 3.3: deck and regular-card management, LocalStorage persistence and validation, pure Leitner scheduling, due-card selection, and a Settings page with day/minute intervals. Decks display total and due counts. Forms validate content and deletion requires confirmation.

The versioned workspace includes decks, cards, review progress, cloze notes, settings and the single session slot. Invalid saved data opens an empty workspace with a recovery warning and is preserved until explicit replacement. Storage failures keep edits in memory and show a warning. Study-session UI, cloze authoring and bonus features are not implemented yet. Scheduling functions are ready for study sessions in section 4.1; there are no grading buttons yet.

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

The 138 tests cover initial state, card defaults, management, validation, due boundaries, storage round trips, malformed JSON, broken references, settings/session restoration, storage denial, write failure and recovery. The 37 scheduling tests additionally cover the transition table in both units, timeouts, input immutability, overdue cards, due ordering and setting changes. These tests run without React or a browser.

## Structure
```text
src/
  domain/
    models.ts    Deck, card, cloze note, session, settings and app-state types
    create.ts    Initial-state and new-card factories
    create.test.ts  Tests for initial-state and scheduling defaults
    management.ts  Pure deck/card operations, validation and due counts
    management.test.ts  Management regression tests
    validation.ts  Runtime shape and relationship checks for saved state
    validation.test.ts  Invalid-data regression tests
    scheduling.ts  Box transitions, review times, due selection and interval settings
    scheduling.test.ts  Transition-table and scheduling regression tests
  storage/
    localState.ts  Loading, saving and safe recovery without React
    localState.test.ts  Storage round-trip and failure tests
  components/
    DeckForm.tsx   Create/rename deck form
    CardForm.tsx   Create/edit regular-card form
    DeckDetail.tsx  Deck cards and card actions
    SettingsPage.tsx  Day/minute selection and interval table
  main.tsx       React entry point with StrictMode
  App.tsx        Shared application state, deck list and deck navigation
  styles.css     Base styles and responsive layout
index.html       Browser entry point
vite.config.ts   React plugin and Node-based domain test configuration
tsconfig.json    Strict TypeScript settings
```

Domain logic stays independent of React. Persistence uses the native LocalStorage API; no routing, storage or global state dependency has been added.

## Review section 3.1
1. Create a deck named `Biology`. Try a blank name and ` biology `; both should be rejected (duplicates ignore case and surrounding whitespace).
2. Rename the deck. Cancel an edit and confirm that the original name stays unchanged.
3. Open the deck by selecting its name. Add two cards; blank or whitespace-only questions/answers should be rejected.
4. Edit a card and verify the displayed content changes. It remains in box 1 and keeps its review time. Tests also cover preserving an advanced box.
5. Cancel card deletion, then confirm it. Return to All decks and check that total and due counts reflect the remaining card.
6. Cancel deck deletion and verify it remains. Confirm deletion and verify it disappears along with its cards.
7. Check the forms and list on a narrow/mobile viewport. From section 3.2 onward, reload should retain all successful changes.

Management uses immutable state changes with validation in the domain layer. New records receive UUIDs in the UI. Deck deletion removes related cards, notes and its session atomically. Card deletion clears a session referencing that card to avoid dangling references; session UI is a later milestone. Cloze cards must eventually be edited through their source note, so the regular-card operations reject them.

Verification performed for section 3.1: strict TypeScript and production build; all 22 domain tests; browser checks for creation, rename/edit, blank fields, duplicate names, due counts, cancellation/confirmation of card and deck deletion; and mobile deck/form layouts at a 375px viewport without horizontal overflow. The unfinished-session cascade is tested at the domain level because sessions cannot yet be created in the UI.

## Review section 3.2 (learner browser checks)
Keep the same URL, including hostname and port, throughout these checks: `localhost` and `127.0.0.1` have separate storage. Start with disposable practice data. Browser checks for this milestone are for the learner; the agent ran code checks only.

1. Create a deck and two cards, edit one and delete the other. Reload. The deck, edited card, counts and box should remain. Reopen the deck after reload; page selection and unsaved form drafts are temporary UI state.
2. Close and reopen the same URL. Data should still be there. Delete a disposable deck and reload to verify it stays deleted.
3. Keep a deck with at least one card, open Developer Tools > Console and back up the saved workspace for the corruption checks:

```js
sessionStorage.setItem('leitner.reviewBackup', localStorage.getItem('leitner.state.v1') ?? '');
```

4. Test malformed JSON:

```js
localStorage.setItem('leitner.state.v1', '{');
location.reload();
```

Expect an empty but usable app and a warning. In the Console, `localStorage.getItem('leitner.state.v1')` should still return `{`. Creating a temporary deck must not overwrite it. Choose **Replace invalid saved data**, cancel, and check it remains unchanged. Choose the button again and confirm; the temporary workspace should now save and survive reload.

5. Test a valid JSON document with a card missing its box, using the backup from step 3:

```js
var testState = JSON.parse(sessionStorage.getItem('leitner.reviewBackup') ?? '{}');
delete testState.cards[0].box;
localStorage.setItem('leitner.state.v1', JSON.stringify(testState));
location.reload();
```

Expect the same safe empty state and warning, with no crash. This check requires a card in the backed-up workspace.

6. Restore the original workspace:

```js
var reviewBackup = sessionStorage.getItem('leitner.reviewBackup');
if (reviewBackup) localStorage.setItem('leitner.state.v1', reviewBackup);
else localStorage.removeItem('leitner.state.v1');
location.reload();
```

After confirming restoration, remove only the temporary backup with `sessionStorage.removeItem('leitner.reviewBackup')`.

Storage denial and quota failures are covered by injected-storage tests, so there is no need to change your browser settings or fill your storage manually. On a real write failure the app keeps edits in memory and offers **Retry saving**. On a read failure it avoids writing to unreadable storage; enable storage and reload to retry reading.

## Section 3.3: scheduling contract
This table was written before the scheduling implementation. Each interval is measured from the time the answer is recorded, using the destination box. Day-based scheduling uses fixed 24-hour days; testing mode substitutes minutes for days.

| Starting box | Correct: destination | Correct: interval | Incorrect: destination | Incorrect: interval |
| --- | --- | --- | --- | --- |
| 1 | 2 | 2 days / minutes | 1 | 1 day / minute |
| 2 | 3 | 4 days / minutes | 1 | 1 day / minute |
| 3 | 4 | 8 days / minutes | 1 | 1 day / minute |
| 4 | 5 | 16 days / minutes | 1 | 1 day / minute |
| 5 | 5 | 16 days / minutes | 1 | 1 day / minute |

A timeout has the same scheduling effect as an incorrect answer. New cards are an exception to waiting for an interval: they start in box 1 and are due immediately. A card is due at `nextReviewAt <= now`.

`scheduleReview(progress, outcome, unit, now)` returns a new box and next review time without changing the input. The supplied `now` makes scheduling deterministic and independent of React, storage and the real clock. Session code will apply the returned progress to the card and save it together with the session result in section 4.1. `dueCards(cards, deckId, now)` returns only due cards from one deck, oldest first, without changing the source order.

## Review section 3.3 (learner checks)
Run the scheduling tests alone, then all checks:

```bash
pnpm test src/domain/scheduling.test.ts
pnpm test
pnpm build
```

Expect 37 scheduling tests, 138 total tests and a successful build (which includes strict TypeScript). The expected transition table was written before implementation and has not been changed to accommodate code behavior.

In your browser:
1. Open **Settings**. Initially, or if you last used standard mode, **Days — standard practice** should be selected with intervals 1, 2, 4, 8 and 16 days.
2. Select **Minutes — testing mode**. The table should show 1, 2, 4, 8 and 16 minutes.
3. Reload and reopen Settings. Minutes should still be selected. Keep the same hostname and port so you use the same LocalStorage.
4. Return to Decks. Existing cards, boxes and due times should be unchanged; changing the unit affects future answers. New cards should still be immediately due in box 1.
5. Switch back to days and verify the table and saved selection again. Also check that the radio controls and table fit on mobile.

To inspect the calculation directly without changing your cards, run this optional snippet in the browser Console while the Vite development server is running:

```js
var scheduler = await import('/src/domain/scheduling.ts');
var checkTime = Date.now();
var nextProgress = scheduler.scheduleReview({ box: 1, nextReviewAt: 0 }, 'correct', 'minutes', checkTime);
console.log(nextProgress.box, (nextProgress.nextReviewAt - checkTime) / 60000);
```

Expect `2 2`: box 2 and a two-minute delay. A correct answer from box 5 yields `5 16`; an incorrect answer from any box yields `1 1`. This snippet needs the development server and does not save or mutate application state. Full grading flows become testable in section 4.1.

Agent verification for this milestone: all 138 tests, strict TypeScript, production build and whitespace checks passed. Browser checks are left to the learner.

## Persistence design
- `leitner.state.v1` stores one JSON document. Successful domain changes write the complete next state synchronously, keeping cards and session progress together. Loading is read-only, including React StrictMode's repeated initialization.
- Missing data starts empty. Validation checks the schema version, required fields, boxes, timestamps, unique identities/names, deck/card/note references and session queues/records before accepting data.
- Invalid JSON or an invalid document starts a recoverable empty workspace without overwriting the original value. Edits stay in memory until the learner confirms replacement. Unsupported versions follow the same path; no migration is claimed yet.
- A failed write preserves the in-memory edit and shows a retry action. The prior saved value remains intact when LocalStorage rejects a write.
- Persistence covers the session/settings models and tests restoration. The interval setting now has UI; study-session UI arrives later. Timer deadlines and undo history are intentionally outside persisted state. Multi-tab synchronization is outside this milestone.

## Data model decisions
- `BoxNumber` accepts only 1 through 5. Timestamps are numbers in milliseconds since the Unix epoch, avoiding Date object conversion when using JSON.
- Cards refer to decks by ID. Regular and cloze cards form a discriminated union using `kind`; only cloze cards carry note/blank references.
- Cloze notes keep source text and ordered blank identities. Each generated cloze card owns its box and review time. Blank reconciliation is a later milestone; stable blank IDs allow edits without using array positions as identity.
- Sessions distinguish active question/answer states from completed results. An active session has a current card and an ordered remaining queue. Completed sessions have an end time and reason. Answers retain before/after progress; statistics are derived from these records instead of stored as duplicate counters.
- Settings default to normal review and day-based intervals. A session snapshots its mode and interval unit. Timer deadlines and undo/redo history will stay in runtime state so reload can reset them as required.
- One versioned `AppState` document holds decks, cards, notes, settings and a single session slot, saved together for consistent card/session updates.
- Types alone do not validate external data. Runtime validation now checks saved JSON, ID uniqueness, references, nonempty content and timestamps before loading. Factories accept already validated input; management validates form content and supplies unique IDs and the current time.

## Dependencies
- React and React DOM render the interface.
- Vite and its React plugin provide the development server and production bundling.
- TypeScript and the React/Node type packages provide static checking for source and tooling.
- Vitest will test scheduling, validation and session transitions independently of the browser UI.

The setup follows [Vite's official guide](https://vite.dev/guide/). Dependency versions are recorded in package.json and pnpm-lock.yaml; dependencies and build output are ignored by Git.

## Verification environment
Node.js 26.7.0 and pnpm 11.25.0.
