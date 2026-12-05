# Design Document

## Overview

The Focus Dashboard is a single-page, client-only productivity start page built with vanilla HTML, CSS, and JavaScript. It comprises four widgets: a greeting widget (live clock, date, time-of-day greeting), a 25-minute focus timer, a persistent to-do list, and a persistent quick-links bar. All persistence uses `window.localStorage`. There is no build step and no backend; the app runs as a static page in Chrome, Firefox, and Edge, and its flat file layout also suits browser-extension packaging.

The design keeps all business logic in pure, DOM-independent functions (greeting selection, timer state transitions, list operations, serialization) so it can be unit- and property-tested without a browser, while a thin rendering layer binds the logic to the DOM.

## Architecture

Three-layer client-side architecture, no framework:

1. **Logic layer** (`js/app.js`, top section): pure functions for greeting selection, timer state, task/quick-link list operations, and serialization. No DOM access, no `Date.now`/`setInterval` inside pure functions — time is passed in.
2. **Storage layer**: a small wrapper module (`storage.js` section inside `js/app.js`) over `localStorage` with `load(key, fallback)` and `save(key, value)`, including JSON validation.
3. **Rendering/interaction layer** (bottom section of `js/app.js`): DOM queries, event listeners, `setInterval` for the clock and timer, and delegated rendering functions per widget.

```mermaid
flowchart TD
    subgraph Browser
        HTML[index.html] --> CSS[css/style.css]
        HTML --> JS[js/app.js]
        JS --> Logic[Logic: greeting, timer, list ops, serialization]
        JS --> Storage[Storage wrapper]
        JS --> DOM[DOM render + event handlers]
        Storage <--> LS[(localStorage)]
        JS -- setInterval 1s --> ClockTick[clock/timer tick]
    end
```

**Key design decisions and rationale:**

- **Single JS file, pure core**: Requirement 5 mandates one JS file. Organizing it as pure functions at the top and DOM code at the bottom preserves testability (PBT needs pure functions) without extra files.
- **Timer as a state machine, not wall-clock math**: the timer holds `remainingSeconds` and a running flag; each tick decrements. This avoids drift issues from comparing `Date` timestamps and makes transitions property-testable.
- **Delegated rendering**: the task list and quick links re-render their container from state on every change, which guarantees the UI always mirrors state and keeps updates incremental (< 100ms, Requirement 6.2).

## Components and Interfaces

### Greeting Widget

- `getGreeting(hour: number): string` — pure. Returns `"Good morning"` for 5 ≤ hour < 12, `"Good afternoon"` for 12 ≤ hour < 18, `"Good evening"` otherwise.
- `startClock(): void` — reads `new Date()`, renders time (`HH:MM`, updated each second), the full date, and `getGreeting(currentHour)`; re-invoked every 1000 ms via `setInterval`.

### Focus Timer

- State: `{ remainingSeconds: number (1500), running: boolean }`.
- `startTimer(state): state` — sets `running = true`.
- `stopTimer(state): state` — sets `running = false`, keeps `remainingSeconds`.
- `resetTimer(state): state` — returns `{ remainingSeconds: 1500, running: false }`.
- `tick(state): state` — pure: if `running` and `remainingSeconds > 0`, decrement; if it would reach 0, set `remainingSeconds = 0` and `running = false`.
- UI: `MM:SS` display plus Start, Stop, Reset buttons. The interval loop only calls `tick` when the state is running; the display renders from state.

### To-Do List

- Task model: `{ id: string, text: string, done: boolean }`.
- Pure list operations: `addTask(list, text)`, `editTask(list, id, newText)`, `toggleTask(list, id)`, `deleteTask(list, id)` — each returns a new list (immutably, so round-trip and invariant tests are straightforward).
- `renderTaskList(list)` — rebuilds the `<ul>` contents; each row has a checkbox (toggle), a label (edit on double-click or edit button), and a delete button.
- Add form: text input + Enter key or Add button; whitespace-only text is rejected.

### Quick Links

- Model: `{ id: string, name: string, url: string }`.
- Pure operations: `addLink(list, name, url)`, `deleteLink(list, id)`.
- `renderQuickLinks(list)` — one button per link, `window.open(url)` / anchor `href` on click. An "Add link" form (name + URL) and a small remove control per button.
- URLs are stored as entered; the render layer prefixes `https://` when the stored value has no scheme.

### Storage Wrapper

- `loadList(key): array` — parses `localStorage.getItem(key)`; on missing key, JSON parse failure, or non-array result, returns `[]`.
- `saveList(key, list)` — `localStorage.setItem(key, JSON.stringify(list))`.
- Keys: `focus-dashboard:tasks`, `focus-dashboard:links`.

## Data Models

```ts
Task      = { id: string, text: string, done: boolean }
QuickLink = { id: string, name: string, url: string }
TimerState = { remainingSeconds: number, running: boolean }

// localStorage payload (JSON-encoded arrays)
"focus-dashboard:tasks" : Task[]
"focus-dashboard:links" : QuickLink[]
```

- `id` is generated with `crypto.randomUUID()` (with a `Date`-based fallback) at creation; IDs are opaque and unique per session.
- Invalid stored data (requirement 3.7 / 4.6) is handled entirely inside `loadList`, so the rest of the app only ever sees a valid array.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

PBT applies to this feature: the greeting function, timer state machine, list operations, and storage serialization are pure logic we own, with meaningful input variation. PBT library: **fast-check** (loaded only as a dev dependency for tests, not shipped with the app, keeping Requirement 5.2 intact).

### Property 1: Greeting maps hour bands correctly

*For any* integer hour 0–23, `getGreeting(hour)` returns "Good morning" when 5 ≤ hour < 12, "Good afternoon" when 12 ≤ hour < 18, and "Good evening" when hour < 5 or hour ≥ 18.

**Validates: Requirements 1.3, 1.4, 1.5**

### Property 2: Timer tick decrements exactly one second while running

*For any* timer state with `running = true` and `remainingSeconds > 0`, `tick` returns a state with `remainingSeconds` decreased by exactly 1; and *for any* state with `running = false` or `remainingSeconds = 0`, `tick` returns the state unchanged.

**Validates: Requirements 2.1, 2.2**

### Property 3: Reset and stop restore a well-known state

*For any* timer state, `resetTimer` returns `{ remainingSeconds: 1500, running: false }`, and `stopTimer` returns a state with `running = false` and the same `remainingSeconds` as the input.

**Validates: Requirements 2.3, 2.4**

### Property 4: Timer stops at zero

*For any* running timer state, applying `tick` repeatedly until `remainingSeconds` reaches 0 yields `running = false` and `remainingSeconds = 0`; further ticks leave the state unchanged (idempotence at zero).

**Validates: Requirements 2.5, 2.1**

### Property 5: Adding a valid task grows the list by one

*For any* task list and any non-whitespace-only text, `addTask` returns a list of length `n + 1` whose new element has `done = false` and the given text, and all prior tasks unchanged.

**Validates: Requirements 3.1**

### Property 6: Editing preserves identity, order, and done state

*For any* task list, any task `id` in it, and any valid new text, `editTask` changes only that task's `text`; every other task, all positions, and the edited task's `done` state are unchanged.

**Validates: Requirements 3.2**

### Property 7: Toggle is an involution

*For any* task list and any task `id` in it, `toggleTask` flips that task's `done` value, and applying `toggleTask` twice yields a list equal to the original.

**Validates: Requirements 3.3**

### Property 8: Deletion removes exactly the target and preserves the rest

*For any* task list and any `id` in it, `deleteTask` returns a list of length `n − 1` with the remaining tasks in their original order; deleting an `id` not in the list returns the list unchanged.

**Validates: Requirements 3.4**

### Property 9: Task storage round trip, with malformed data fallback

*For any* list of tasks, `saveList` then `loadList` returns an equal list; and *for any* string (or absence) stored under the tasks key that is not a JSON-encoded array of valid tasks, `loadList` returns `[]` without throwing.

**Validates: Requirements 3.5, 3.6, 3.7**

### Property 10: Quick link storage round trip, with malformed data fallback

*For any* list of quick links, `saveList` then `loadList` returns an equal list; and *for any* invalid stored value, `loadList` returns `[]` without throwing. Additionally, for any list and valid name/URL, `addLink` grows the list by one, and `deleteLink` shrinks it by one while preserving the order of the rest.

**Validates: Requirements 4.3, 4.4, 4.5, 4.6**

## Error Handling

- **Invalid localStorage data**: `loadList` catches `JSON.parse` failures, missing keys, and non-array payloads, returning `[]` (Requirements 3.7, 4.6). The app renders an empty list; the user never sees an error.
- **localStorage unavailable** (private mode edge cases): the storage wrapper falls back to an in-memory `Map`, so the session still works, just without persistence.
- **Invalid input**: whitespace-only task text and empty link name/URL are rejected client-side; the add form is not submitted and the list state is unchanged.
- **Timer edge**: ticks are ignored when not running; reaching zero stops the timer so the display never goes negative.
- **Quick link URL without scheme**: the render layer normalizes to `https://…` to avoid relative navigation.

## Testing Strategy

Dual approach: property-based tests for the pure logic core, plus example-based unit and smoke tests for DOM wiring.

**Property tests (fast-check, 100+ iterations each; test files under `tests/`, run with `vitest --run`):**
- One property test per Property 1–10 above, tagged `// Feature: focus-dashboard, Property N: <title>`.
- Generators: hours (0–23), timer states, arbitrary task/link lists (ids, texts incl. unicode/whitespace variants), and arbitrary strings for malformed-storage cases.
- The storage wrapper is tested against a mock `localStorage` implementation (in-memory `Map`).

**Unit/example tests:**
- Clock rendering with a fixed `Date` (assert time, date, greeting strings rendered).
- Timer UI: initial display `25:00`; simulated ticks show `24:59`; reset shows `25:00` and stops; stop freezes the display.
- DOM integration: add a task via the form, toggle, edit, delete — verify rendered rows and that `localStorage` was written (mocked).
- Quick links: add, click-through uses expected href, remove.

**Smoke tests:**
- `index.html` references exactly one CSS file (`css/style.css`) and one JS file (`js/app.js`); no external script tags.
- Page loads without console errors in Chrome/Firefox/Edge (manual checklist, since no E2E runner is warranted for this size of project).

**Not automated (manual verification):** sub-second initial load (6.1), perceptual update latency (6.2), and the clean/minimal aesthetic (6.3).
