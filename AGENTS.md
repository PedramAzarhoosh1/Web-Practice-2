# Project instructions

## Stack and scope
- Use React and strict TypeScript with Vite and pnpm. This is a browser-only app using LocalStorage; do not introduce a backend.
- Follow PRD.md and the assignment PDF. Implement required work before bonus features.
- Add dependencies only for a clear need and record their purpose for the report. Prefer native forms, local React state and plain CSS initially.

## Commands
The setup provides these commands. Tests cover initial state, management, runtime validation, storage round trips/failures, all five scheduling transitions in both units, timeouts, due boundaries/ordering and interval setting changes; extend them with each domain feature.
- `pnpm install`: install dependencies.
- `pnpm dev`: start the local development server.
- `pnpm typecheck`: check TypeScript without emitting output.
- `pnpm test`: run domain and validation tests once.
- `pnpm build`: typecheck and create a production build.
- `pnpm preview`: preview the production build.

## Code rules
- Keep scheduling, validation, cloze reconciliation and session transitions separate from UI components. Pass the current time into domain functions to make behavior testable.
- Define precise models for decks, cards, cloze notes, sessions and settings. Avoid `any`, type assertions and suppression comments; narrow unknown external data with runtime checks.
- Keep form state and temporary UI state in the owning component or nearest shared parent. Derive search/filter results from the original collection.
- Validate all stored/imported data, including cross-record references. Do not silently overwrite current data with a failed import.
- Persist card changes and session progress consistently. Permit only one unfinished session.
- Keep files focused and avoid duplicate business rules. Use accessible HTML, responsive CSS and reduced-motion support.

## Work and verification
- Proceed one walkthrough milestone at a time. Complete the work and verification, then stop and give the learner the files to review and an exact suggested commit command and message. The learner handles all reviews and commits; do not stage files or create commits.
- The learner performs browser checks from section 3.2 onward. Do not open or control a browser to test the app; run code checks and give the learner exact manual steps and expected results.
- Keep PRD.md and this file committed before application code. Update documentation when decisions change.
- Track package.json, the pnpm lockfile, source and shared configuration. Ignore node_modules/, dist/, logs, env.local, local environment files and machine-specific settings.
- Before storage implementation, discuss failure cases and test malformed JSON and a card missing its box.
- Write the five-box correct/incorrect transition table before the scheduling implementation; do not change expected behavior to make tests pass.
- Explain question, answer and finished states and button transitions before session implementation.
- Before debugging timers, record the learner's hypothesis and use observations to explain effect cleanup.
- Verify meaningful edge cases: exact due boundaries, reload during a session, hidden-tab timeout, duplicate grading, cloze edits preserving progress and invalid import leaving data unchanged.
- Finish with the assignment's manual scenarios, mobile checks, typecheck and build. Report checks actually performed and any limitations.

## Common mistakes to prevent
- Scheduling from the old box instead of the destination box.
- Resetting all cloze card progress when editing a note.
- Restarting the timer when revealing an answer or counting interval ticks instead of using a deadline.
- Leaving timers active after card changes or recording both a click and a timeout.
- Treating valid JSON as valid application data.
- Mutating original cards during filtering, undo or written practice.
- Changing unanswered cards when ending a session early.
- Committing generated output, dependencies, secrets or local settings.

## Collaboration record
- The learner requested that the agent draft PRD.md and AGENTS.md. These files are agent-authored drafts, which departs from the walkthrough's instruction that the learner author them. Do not describe them as learner-authored.
- The walkthrough also asks the learner to write data models and request agent critique. The learner instead requested agent implementation of this milestone; the models and initial factory tests are agent-authored and provided for learner review.
- Keep real prompts, decisions, observations and mistakes for the final report. Do not invent student work, debugging events, test results or agent mistakes.
