# Leitner flashcards

A React + TypeScript practice project for a browser-only Leitner flashcard app. See [PRD.md](PRD.md) for acceptance criteria and [AGENTS.md](AGENTS.md) for development rules.

## Current milestone
UI review fixes: the header theme button switches between light and dark and saves the choice with workspace settings. Workspaces without a saved theme initially follow the system preference. Deck tiles open from their title, counts or empty space; Rename/Delete remain independent controls. Keyboard users can focus the deck title button and press Enter or Space.

Manual review: toggle the theme, reload and verify it remains selected; inspect cards, forms, Settings, warnings and results in both themes. Click the empty area of a deck tile, then check Rename/Delete without navigating into the deck. Verify keyboard focus is visible around the tile and action buttons. The agent has not performed browser checks for these changes.

Completed through PDF section 5.3, including cloze notes, undo and redo in normal study, and written practice.

The versioned workspace includes decks, cards, review progress, cloze notes, settings and the single session slot. Invalid saved data opens an empty workspace with a recovery warning and is preserved until explicit replacement. Storage failures keep edits in memory and show a warning. Timed mode has a 15-second deadline per card, a final-five-second warning, automatic timeout grading and a timeout count in results. The All Cards page combines case-insensitive search with due filters; Settings exports and validates JSON backups before replacement.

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

The 200 tests cover initial state, management, validation, storage, scheduling and study sessions. There are 37 scheduling tests, 23 normal-session tests, 15 timed-session tests and 3 timer-watcher tests. Session checks include oldest-first queues, reveal-before-grade, stale-command rejection, interval snapshots, accurate results, early ending, reload recovery and atomic progress persistence. These tests run without React or a browser.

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
    sessions.ts  Start, reveal, grade, early ending and result calculations
    sessions.test.ts  Session transitions and persistence regression tests
    timing.ts    Runtime deadline values and remaining-time calculation
    timedSessions.test.ts  Timeout, deadline boundary and race tests
  hooks/
    useWorkspace.ts  Saved workspace and commands against the latest state
    useNow.ts  Due-count clock with effect cleanup
    useTimedSession.ts  Per-card countdown, visibility/focus checks and cleanup
  timing/
    watchDeadline.ts  Wall-clock watcher with explicit disposal
    watchDeadline.test.ts  Throttling and cleanup tests
  storage/
    localState.ts  Loading, saving and safe recovery without React
    localState.test.ts  Storage round-trip and failure tests
  components/
    DeckForm.tsx   Create/rename deck form
    CardForm.tsx   Create/edit regular-card form
    DeckDetail.tsx  Deck cards and card actions
    SettingsPage.tsx  Day/minute selection and interval table
    StudyPage.tsx   Question/answer session UI
    SessionResults.tsx  Completed and early-ended session summaries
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

Management uses immutable state changes with validation in the domain layer. New records receive UUIDs in the UI. Deck deletion removes related cards, notes and its session atomically. Card deletion clears a session referencing that card to avoid dangling references. Edit or delete generated cloze cards through their source note.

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

`scheduleReview(progress, outcome, unit, now)` returns a new box and next review time without changing the input. The supplied `now` makes scheduling deterministic and independent of React, storage and the real clock. Session code applies the returned progress to the card and saves it together with the recorded answer. `dueCards(cards, deckId, now)` returns only due cards from one deck, oldest first, without changing the source order.

## Review section 3.3 (learner checks)
Run the scheduling tests alone, then all checks:

```bash
pnpm test src/domain/scheduling.test.ts
pnpm test
pnpm build
```

Expect 37 scheduling tests, 200 total tests at the current milestone, and a successful build (which includes strict TypeScript). The expected transition table was written before implementation and has not been changed to accommodate code behavior.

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

Expect `2 2`: box 2 and a two-minute delay. A correct answer from box 5 yields `5 16`; an incorrect answer from any box yields `1 1`. This snippet needs the development server and does not save or mutate application state. Grading flows are now testable through study sessions.

Agent verification at section 3.3: all 138 tests then present, strict TypeScript, production build and whitespace checks passed. Browser checks are left to the learner.

## Section 4.1: session state contract
The states and button transitions were specified before implementation:

```text
No session -- Start study (due cards exist) --> Question
Question -- Reveal answer -------------------> Answer
Answer -- I knew it / I didn't know it -------> Next question
Answer -- Last grade ------------------------> Results
Question or Answer -- End session -----------> Results (ended early)
Question or Answer -- Leave page / Reload ---> Same card and phase on return
```

Grading is unavailable before reveal. Every command carries the session and card identity it was intended for; stale commands are rejected. Only one unfinished session is allowed. A session snapshots the currently due card IDs in oldest-first order; newly added or newly due cards wait for the next session. Early ending never changes unanswered cards. With no due cards, no session starts, and the next review time is shown when the deck has cards.

## Review section 4.1 (learner checks)
Run the session tests and complete checks:

```bash
pnpm test src/domain/sessions.test.ts
pnpm test
pnpm build
```

Expect 23 normal-session tests, 200 total tests and a successful build. Run `pnpm dev` for the manual checks below. Keep the same app URL for reload tests and use a new disposable deck so earlier progress does not affect the results.

1. In Settings, choose Minutes and Normal study mode. Create a deck called `Session demo` with three regular cards, in order, and distinct questions/answers. Open the deck and choose **Start study**. Only the first question should appear; grading buttons and the answer should be hidden.
2. Select **Reveal answer**, then **I knew it**. The second question should appear with its answer hidden. Reload: the app should reopen Study on this same second question, retaining the first grade.
3. Reveal the second answer and reload again. The same second card and revealed answer should return. Select **I didn’t know it**. Reveal the third answer and select **I knew it**.
4. Results should show 2 correct, 1 incorrect, 66.7% success, 2 cards that changed box, and an elapsed duration. The first and third cards are now box 2 with a two-minute delay measured from their answer times; the second remains box 1 with a one-minute delay. Select **Back to deck** to inspect them.
5. Before those intervals expire, **Start study** should be disabled and the nearest next review date shown. With Minutes selected, the first card to become due should enable Start study automatically as time passes. An empty deck should offer adding cards instead of starting an empty session.
6. For early ending, create another deck with two new cards. Start study and grade only the first. Leave through Decks, open another deck and verify you can only resume the existing session, not start a second one. Return through **Study** or **Resume current session**.
7. Select **End session** and cancel; the current card should remain. Select it again and confirm. Results should show just the one recorded grade and an early-ending message. The unanswered card should remain box 1 and immediately due; it was not graded by ending the session.
8. In another short session, try rapidly double-clicking a grading button. Only one answer should be recorded for that card. A stale-command message may appear, but the next card must still require Reveal answer and its own grade.
9. Leave a session unfinished, navigate to Settings and change the interval unit, then return to Study. The session keeps the unit it started with; the new setting applies to the next session. Reload once more to verify this snapshot is preserved.
10. Check the study and results layouts on mobile and with keyboard navigation. New questions receive focus, controls have visible focus, and answers remain hidden until revealed.

Session duration is wall-clock elapsed time from start to finish, including time away from the page. Zero-answer early endings report 0% success without division errors. Only the latest session/results are stored; starting a new session replaces completed results. Normal mode has no countdown; timed mode is available from section 4.2. Deleting a deck removes its session; deleting a referenced card clears its session while other cards retain their recorded progress. Confirmation messages explain this.

Session logic is pure and separate from UI. The workspace hook synchronously updates its latest snapshot before rendering so rapid/stale events run against the current session. Each reveal and grade is saved; a grade writes the changed card and answer record together as one LocalStorage document. Due counts refresh every second and when the page becomes visible; the clock effect cleans up its interval and event listener. No UI/browser tests were run by the agent for this milestone.

## Review section 4.2 (learner checks)
Run each command separately:

```bash
pnpm test src/domain/timedSessions.test.ts src/timing/watchDeadline.test.ts
pnpm test
pnpm build
pnpm dev
```

Expect 18 focused tests, 200 total tests, and a successful build including strict TypeScript. Browser tests are performed by the learner.

1. In Settings, choose **Timed — 15 seconds per card** and **Minutes — testing mode**. Reload and verify both choices persist. Create a new disposable deck with three cards and start study.
2. Do not reveal the first card. Expect a countdown starting at 15, a visual warning at 5 seconds and below, then one automatic incorrect answer and advancement to the second question. A timeout does not require revealing the answer.
3. Wait a few seconds on the second card, then reveal it. The countdown must continue from its remaining time rather than restarting. Double-click **I knew it** before expiry. Only the second card should be graded once; the third card must not be graded by the same clicks.
4. On the third card, reveal the answer, wait a few seconds and reload. The same revealed card should return with a fresh 15 seconds; the first two grades must remain. Grade it correctly. Results should show 2 correct, 1 incorrect, 1 timed out and 66.7% success. With three new box-1 cards, two cards change box; the timed-out card stays in box 1 and is due one minute after the timeout.
5. In another fresh timed deck, switch browser tabs for more than 15 seconds, then return. The expired card must already be graded or expire immediately on return, without receiving an extra 15 seconds. Browser throttling/suspension can defer callbacks until return; grading still checks the absolute deadline. More than one card can expire if the browser continues running callbacks in the background.
6. In a short timed session, reveal an answer and try grading just as the countdown expires. A late click must count as a timeout, and the card must be recorded only once. The code tests cover the exact boundary and both callback orders deterministically.
7. Navigate to Settings during timed study and select Normal. Return to Study: the current session remains timed, because it snapshots its starting mode. End it early, then start a fresh session; the new session should be normal with no timer. Mode choice is separate from the day/minute interval setting.
8. Check the warning and countdown in both themes and on mobile. Try End session before expiry: unanswered cards stay unchanged. If a confirmation dialog remains open past the deadline, the expired current card is counted as a timeout before the session ends.

Timed deadlines are runtime-only tokens associated with a session/card pair. They are retained across reveal and navigation but recreated on reload. `gradeStudyCard` checks the deadline itself so a late click cannot beat a delayed callback. The watcher polls the absolute wall clock and rechecks on visibility/focus events. Its effect cleans up the interval and both listeners on a card change, session end or unmount; it does not reset a deadline when React StrictMode reruns effect setup. No animation is used for the warning. No browser verification was performed by the agent.

## Persistence design
- `leitner.state.v1` stores one JSON document. Successful domain changes write the complete next state synchronously, keeping cards and session progress together. Loading is read-only, including React StrictMode's repeated initialization.
- Missing data starts empty. Validation checks the schema version, required fields, boxes, timestamps, unique identities/names, deck/card/note references and session queues/records before accepting data.
- Invalid JSON or an invalid document starts a recoverable empty workspace without overwriting the original value. Edits stay in memory until the learner confirms replacement. Unsupported versions follow the same path; no migration is claimed yet.
- A failed write preserves the in-memory edit and shows a retry action. The prior saved value remains intact when LocalStorage rejects a write.
- Persistence covers the session/settings models and tests restoration. Interval settings and normal study sessions now have UI, including restoring the same question/answer phase and already recorded grades. Timer deadlines and undo history are intentionally outside persisted state. Multi-tab synchronization is outside this milestone.

## Data model decisions
- `BoxNumber` accepts only 1 through 5. Timestamps are numbers in milliseconds since the Unix epoch, avoiding Date object conversion when using JSON.
- Cards refer to decks by ID. Regular and cloze cards form a discriminated union using `kind`; only cloze cards carry note/blank references.
- Cloze notes keep source text and ordered blank identities. Each generated cloze card owns its box and review time. Edits match unchanged answers by text. Identical answers keep their IDs in order of occurrence.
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

## Review sections 4.3 and 4.4
Run `pnpm test` and `pnpm build` separately, then `pnpm dev` to open the app. Expect 200 tests and a successful build. Browser review is yours.

1. Create a few cards with distinct questions and answers. Open **All cards**. Search using upper/lowercase text from a question, then from an answer. Verify both match. Clear search; all cards should return.
2. In Settings choose Minutes, then study one card so it becomes due later. In All cards choose **Due** and **Not due**. Search while a filter is active; only cards matching both conditions should show. Clear search and switch back to All; no cards should disappear from the original deck.
3. Go to Settings and select **Export JSON**. Save the file. Edit a deck or card, then import that file. Confirm replacement; the original exported data and review progress should return after reload. Export again and check that it contains decks, cards, settings and the current session.
4. Try importing a non-JSON text file renamed `.json`, and a JSON file with a card missing its `box`. The app should show an error without changing existing data. Cancel the confirmation for a valid file; data must also remain unchanged.
5. Check All cards, Settings, the study card and results on a narrow phone viewport in both themes. Inputs and controls should fit, keyboard focus should be visible, and the study card should remain the main focus. Motion is not needed for these flows.

Import replaces the whole workspace, including settings and the latest session, after full structural validation and a confirmation. It does not merge records. Export uses the same versioned format stored locally. Invalid imports never call the workspace update. The filter derives a visible list from the original cards; it never stores filtered results. No additional libraries were needed.


## Review sections 5.1 through 5.3

Run `pnpm test`, `pnpm build`, and `pnpm dev`. Use the address printed by Vite.

1. In a fresh deck, select **Add cloze note** and save `The [[Earth]] orbits the [[Sun]].` Expect two cards with one hidden blank each. Try saving a note without markers and a note with an unclosed marker. Both should show an error.
2. Study the Earth card and mark it correct. End the review early and check that Earth is in Box 2. Edit the note to `The [[Moon]] orbits the [[Earth]].` The Sun card should disappear, Earth should retain its box and exact review date, and Moon should start in Box 1 and be due. Reload to verify persistence.
3. In a fresh deck with several due cards, start a normal study and grade the first. **Undo grade** should restore its revealed answer, previous progress, and the original session count. **Redo grade** should bring back the exact grade and review date. Undo again, grade differently, and verify redo is gone. Reload during an active session to check that the latest grade persists but undo history is gone. Confirm that timed study has no undo or redo.
4. After finishing any active review, start **Written practice** from a deck. Use surrounding spaces on one correct answer and deliberately miss another. Expect immediate feedback, final totals, and the question, your response, and the correct answer for the mistake. Check that the card boxes and review dates are the same before and after the quiz. Leaving or reloading discards the quiz.
5. On **All cards**, check the **Review status** dropdown in both themes and on a narrow screen. It should have a flat background, a single chevron, visible keyboard focus, and selectable options via arrow keys.

### Test minutes and start another review

In **Settings**, select **Normal** and **Minutes — testing mode**, then create a fresh deck with two cards. Start study, reveal the first card, choose **I didn’t know it**, and end the session before answering the second card. On the results page, **Start another study** should be available because the second card is still due. The first card returns to Box 1 and becomes due 1 minute after grading. A correct answer from Box 1 goes to Box 2 and is due after 2 minutes. When every card is scheduled for later, results and the deck show the next review time. Minute mode applies to new sessions and future grades. It does not change review dates already saved.

Results report elapsed wall time, including time away from an unfinished session. Long durations show days and hours. Written practice uses the whole deck regardless of due dates once any active review has ended.

## Section 6 final verification

[Final PDF report](output/pdf/leitner-final-report.pdf)

Run `pnpm test`, `pnpm typecheck`, and `pnpm build`. The final agent run passed all 200 tests and the production build. The screenshots in the report are from the learner's browser. Record the results of the following manual scenarios yourself.

For clean test data, run `pnpm dev --port 4174 --strictPort` and use the exact URL Vite prints throughout this checklist. This uses a separate LocalStorage origin from the default dev server. Use disposable decks, especially for the corruption scenario.

| # | Browser check | Expected result |
| --- | --- | --- |
| 1 | Create a deck with three flashcards. Edit one, delete another, and reload. | Only two cards remain, including the edited text. Deck counts agree. |
| 2 | Select **Normal** and **Minutes — testing mode**. Study a fresh two-card deck. Grade one correct and one incorrect. | The results show 1 correct and 1 incorrect. The cards land in Box 2 and Box 1, due 2 and 1 minutes after their respective grades. When no cards are due, the next review time is shown. |
| 3 | Select **Timed** for a fresh two-card deck. Let card 1 expire. On card 2, reveal the answer and double-click the grade button before expiry. Repeat with a fresh deck and leave the tab in the background for over 15 seconds. | There is a final-five-second warning, a timeout is recorded once as incorrect, and a double-click grades the second card once. On returning to the backgrounded tab, the expired card advances at the next check if it has not advanced already. |
| 4 | In a new two-card session, grade the first card, reveal the second, and reload. | The second card, its revealed answer and the first grade remain. A timed session starts a fresh 15-second countdown for the current card after reload. |
| 5 | In the disposable origin only, export a backup, then run the corruption check below. | The app shows a recovery warning and keeps the original invalid value until explicitly replaced. |
| 6 | Export JSON, rename a test deck, then import the valid export and confirm. Try again with a copy missing a card's `box`. | The valid file restores the previous deck name and progress after reload. The invalid file reports an error and leaves current data intact. |
| 7 | At 375 px wide, open **All cards**, type part of a card's answer with altered capitalization, and select **Due** or **Not due**. Check both themes and keyboard focus. | Search and filter apply together, and clearing them restores the list. Inputs, results, deck actions and study controls fit without horizontal scrolling. |
| 8 | Run the three terminal checks above before committing. | Tests, standalone typecheck and the production build exit successfully. |

For step 5, use the browser Console:

```js
localStorage.setItem('leitner.state.v1', '{')
location.reload()
```

After the warning appears, `localStorage.getItem('leitner.state.v1')` should still return `'{'`. To restore the test workspace, use **Replace invalid saved data**, confirm, and import the backup from Settings. For cloze, undo/redo and written practice, also review the [Part 5 scenarios](#review-sections-51-through-53).
