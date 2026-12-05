# Implementation Plan: Focus Dashboard

## Overview

Build a client-only focus dashboard start page from three files: `index.html`, `css/style.css`, and `js/app.js` (Requirement 5.1, 5.2). The JS file is organized as a pure logic core (greeting, timer state machine, task/link list operations, storage wrapper) at the top and a DOM wiring layer at the bottom, so the logic stays testable while the app needs no build step and no backend (Requirement 5.3). Persistence uses `window.localStorage` via a defensive wrapper. Implementation language: vanilla JavaScript (ES2020+), no frameworks.

## Tasks

- [x] 1. Create project structure and HTML skeleton
  - [x] 1.1 Create `index.html` with widget layout and single asset references
    - Create `index.html`, `css/`, `js/` directories; link exactly one stylesheet `css/style.css` and one script `js/app.js` (deferred), no external scripts
    - Markup: header area for greeting (time, date, greeting text), focus timer card (MM:SS display, Start/Stop/Reset buttons), to-do card (input + Add button, empty `<ul id="task-list">`), quick-links card (name/URL inputs, Add button, empty `<div id="quick-links">`)
    - _Requirements: 5.1, 5.2, 6.3_

- [x] 2. Implement pure logic core in `js/app.js`
  - [x] 2.1 Implement greeting function
    - `getGreeting(hour)`: "Good morning" for 5 ≤ hour < 12, "Good afternoon" for 12 ≤ hour < 18, "Good evening" otherwise
    - _Requirements: 1.3, 1.4, 1.5_
  - [x] 2.2 Implement timer state machine
    - `startTimer`, `stopTimer`, `resetTimer` (returns `{ remainingSeconds: 1500, running: false }`), pure `tick` (decrement by 1 when running and > 0; stop at 0, idempotent at zero, no-op when not running)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_
  - [x] 2.3 Implement pure task list operations
    - Immutable `addTask(list, text)` (rejects whitespace-only text, new task `done: false`, unique `id`), `editTask(list, id, newText)`, `toggleTask(list, id)`, `deleteTask(list, id)`; unknown ids return the list unchanged
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
  - [x] 2.4 Implement pure quick link operations
    - Immutable `addLink(list, name, url)` (rejects empty name/URL), `deleteLink(list, id)`; `normalizeUrl(url)` prefixes `https://` when no scheme present
    - _Requirements: 4.3, 4.4_
  - [x] 2.5 Implement storage wrapper
    - `loadList(key)`: returns `[]` on missing key, JSON parse failure, or non-array payload, without throwing; `saveList(key, list)`; fall back to an in-memory `Map` when `localStorage` is unavailable; keys `focus-dashboard:tasks` and `focus-dashboard:links`
    - _Requirements: 3.5, 3.6, 3.7, 4.5, 4.6, 5.3_

- [x] 3. Build CSS for clean, minimal, responsive interface
  - [x] 3.1 Create `css/style.css`
    - Minimal typography, clear visual hierarchy, centered single-column layout that adapts to narrow viewports; card styling for timer, tasks, links; visible focus/hover states for buttons and checkboxes
    - _Requirements: 6.3, 5.4_

- [x] 4. Wire DOM interaction layer
  - [x] 4.1 Wire greeting widget
    - On load, render time (HH:MM), full date, and greeting; `setInterval` 1000 ms re-render using `getGreeting(currentHour)`
    - _Requirements: 1.1, 1.2_
  - [x] 4.2 Wire focus timer
    - Render `MM:SS` from timer state (initial 25:00); Start/Stop/Reset buttons call the state-machine functions; a 1 s interval ticks only while running and re-renders the display; reaching zero displays 00:00 and stops
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_
  - [x] 4.3 Wire to-do list
    - Add form (Enter key or Add button) → `addTask` → `renderTaskList` re-render; per-row checkbox toggles done, edit control (double-click label or edit button) saves new text, delete button removes; every mutation calls `saveList`, then re-renders from state
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 6.2_
  - [x] 4.4 Wire quick links
    - Add form (name + URL) → `addLink` → render one button per link opening `normalizeUrl(url)` in a new tab; per-link remove control; every mutation calls `saveList` then re-renders
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 6.2_
  - [x] 4.5 Initialize app state from Local Storage on page load
    - On DOMContentLoaded: `loadList` tasks and links, render both lists, set initial timer state; invalid/missing stored data yields empty lists with no errors
    - _Requirements: 3.6, 3.7, 4.5, 4.6_

- [x] 5. Checkpoint - Verify dashboard end to end
  - Open `index.html` in Chrome, Firefox, and Edge; verify greeting updates, timer start/stop/reset reaches 00:00, task add/edit/toggle/delete and quick link add/open/remove persist across page reloads, and invalid stored data does not break the page; ensure all optional tests (if implemented) pass. Ask the user if questions arise.
  - _Requirements: 1.1, 2.1–2.5, 3.1–3.7, 4.1–4.6, 5.4_

- [ ] 6. Optional property-based and unit tests
  - [ ]* 6.1 Set up vitest + fast-check dev tooling
    - Add `vitest` and `fast-check` as dev dependencies (not shipped with the app); add a `tests/` directory and a `npm test` script running `vitest --run`
    - _Requirements: 5.2_
  - [ ]* 6.2 Write property tests for greeting and timer
    - **Property 1: Greeting maps hour bands correctly** (validates Requirements 1.3, 1.4, 1.5)
    - **Property 2: Timer tick decrements exactly one second while running** (validates Requirements 2.1, 2.2)
    - **Property 3: Reset and stop restore a well-known state** (validates Requirements 2.3, 2.4)
    - **Property 4: Timer stops at zero, idempotent** (validates Requirements 2.5, 2.1)
  - [ ]* 6.3 Write property tests for list operations and storage
    - **Property 5: Adding a valid task grows the list by one** (validates Requirement 3.1)
    - **Property 6: Editing preserves identity, order, and done state** (validates Requirement 3.2)
    - **Property 7: Toggle is an involution** (validates Requirement 3.3)
    - **Property 8: Deletion removes exactly the target** (validates Requirement 3.4)
    - **Property 9: Task storage round trip with malformed fallback** (validates Requirements 3.5, 3.6, 3.7)
    - **Property 10: Quick link storage round trip with malformed fallback** (validates Requirements 4.3, 4.4, 4.5, 4.6)
  - [ ]* 6.4 Write unit tests for DOM wiring
    - Fixed-date clock rendering, timer display 25:00 → 24:59 → reset, form-driven add/toggle/edit/delete with mocked `localStorage`, quick link href normalization and removal
    - _Requirements: 1.1, 2.2, 3.1–3.5, 4.1–4.4_

- [x] 7. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass (or are cleanly skipped per the no-test-setup MVP note), ask the user if questions arise.

- [x] 8. Feature enhancements: theme toggle, name popup, duplicate prevention
  - [x] 8.1 Add dark/light mode toggle switch
    - Add a switch button in `index.html` (header), `body.dark`/`:root` CSS variable themes in `css/style.css`, toggle logic in `js/app.js` persisting choice in `localStorage` (key `theme`), defaulting to system preference; apply saved theme before first paint to avoid flash
  - [x] 8.2 Add first-visit name popup used in greeting
    - On first open (no `name` in `localStorage`) show a modal popup asking for the user's name; save it and use it in the greeting, e.g. "Good morning, Andika"; re-ask only if name is missing/empty; allow editing the name later via the greeting
  - [x] 8.3 Prevent duplicate tasks
    - When adding a task, compare (case-insensitive, trimmed) against existing task texts; if a duplicate exists, show an inline error message and do not add; applies to both add form and Enter key
  - [x] 8.4 Replace click-greeting name change with a Change Name button next to the theme toggle
    - Remove the interactive-greeting behavior (click, role=button, tabindex, dotted underline on h1#greeting); add a Change Name button (`#name-change-btn`) placed to the LEFT of the `#theme-toggle` switch in a fixed top-right control cluster; theme-aware styling, aria-label; clicking it opens the existing name modal prefilled; keep first-visit auto-open

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP — the project criteria say no test setup is required.
- Each task references specific requirements for traceability.
- All logic lives in `js/app.js` per Requirement 5.1; the pure core must stay DOM-free so optional tests (task 6) can import it.
- `index.html`, `css/style.css`, and `js/app.js` are each written by a single task, so file-level conflicts are avoided by task ordering.
- Manual verification covers performance and aesthetic criteria (6.1, 6.2, 6.3) and cross-browser behavior (5.4).

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5", "3.1"] },
    { "id": 2, "tasks": ["4.1", "4.2", "4.3", "4.4", "4.5"] },
    { "id": 3, "tasks": ["5"] },
    { "id": 4, "tasks": ["6.1"] },
    { "id": 5, "tasks": ["6.2", "6.3", "6.4"] },
    { "id": 6, "tasks": ["7"] }
  ]
}
```
