// Focus Dashboard
// Organization: pure logic core at the top (DOM-free), DOM wiring at the bottom.

// ---------------------------------------------------------------------------
// Pure logic core
// ---------------------------------------------------------------------------

/**
 * Return a greeting string for the given hour of the day (0-23).
 * "Good morning" for 5 <= hour < 12, "Good afternoon" for 12 <= hour < 18,
 * "Good evening" otherwise. (Requirements 1.3, 1.4, 1.5)
 *
 * @param {number} hour - Hour of the day (0-23).
 * @returns {string} Greeting text.
 */
function getGreeting(hour) {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 18) return "Good afternoon";
  return "Good evening";
}

/**
 * Combine a greeting text and an optional user name into the final greeting
 * string: "Good morning, Andika" when a non-empty name is given, or the
 * greeting text unchanged when the name is missing/blank. Pure, DOM-free.
 * (Task 8.2)
 *
 * @param {string} greetingText - Base greeting, e.g. "Good morning".
 * @param {string} [name] - User name (will be trimmed).
 * @returns {string} The formatted greeting.
 */
function formatGreeting(greetingText, name) {
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (trimmed === "") {
    return greetingText;
  }
  return `${greetingText}, ${trimmed}`;
}

/**
 * Focus timer initial duration in seconds (25 minutes). (Requirement 2.1)
 * @type {number}
 */
const TIMER_DURATION_SECONDS = 1500;

/**
 * Create the initial timer state: 25:00, not running. (Requirement 2.1)
 *
 * @returns {{ remainingSeconds: number, running: boolean }} Fresh timer state.
 */
function createTimerState() {
  return { remainingSeconds: TIMER_DURATION_SECONDS, running: false };
}

/**
 * Start the timer. Returns a NEW state object; never mutates the input.
 * A timer at 00:00 cannot be restarted; reset it first. (Requirements 2.2, 2.5)
 *
 * @param {{ remainingSeconds: number, running: boolean }} state - Current state.
 * @returns {{ remainingSeconds: number, running: boolean }} New state with running: true, or the input state when already at zero.
 */
function startTimer(state) {
  if (state.remainingSeconds <= 0) {
    return { remainingSeconds: state.remainingSeconds, running: false };
  }
  return { remainingSeconds: state.remainingSeconds, running: true };
}

/**
 * Stop (pause) the timer, keeping the remaining time. Returns a NEW state
 * object; never mutates the input. (Requirement 2.3)
 *
 * @param {{ remainingSeconds: number, running: boolean }} state - Current state.
 * @returns {{ remainingSeconds: number, running: boolean }} New state with running: false.
 */
function stopTimer(state) {
  return { remainingSeconds: state.remainingSeconds, running: false };
}

/**
 * Reset the timer to the full 25:00 duration, not running. (Requirement 2.4)
 *
 * @param {{ remainingSeconds: number, running: boolean }} state - Current state (ignored).
 * @returns {{ remainingSeconds: number, running: boolean }} Reset state.
 */
function resetTimer() {
  return { remainingSeconds: TIMER_DURATION_SECONDS, running: false };
}

/**
 * Advance the timer by one second. Pure: returns a NEW state object and never
 * mutates the input. (Requirement 2.5)
 *
 * - When running and time remains, remainingSeconds decreases by 1.
 * - When the decrement reaches 0, the timer stops (running: false).
 * - When not running, or already at zero, this is a no-op returning an
 *   equal state (idempotent at zero).
 *
 * @param {{ remainingSeconds: number, running: boolean }} state - Current state.
 * @returns {{ remainingSeconds: number, running: boolean }} Next state.
 */
function tick(state) {
  if (!state.running || state.remainingSeconds <= 0) {
    return { remainingSeconds: state.remainingSeconds, running: state.running };
  }
  const next = state.remainingSeconds - 1;
  return { remainingSeconds: next, running: next > 0 };
}

/**
 * Generate a unique id string. Prefers crypto.randomUUID() when available,
 * falling back to a Date-based id. (Requirements 3.1, 3.2)
 *
 * @returns {string} Unique id.
 */
function generateId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Check whether a task with the given text (case-insensitive, trimmed)
 * already exists in the list. Optionally excludes one task id so an edit
 * can compare against every OTHER task. Pure, DOM-free. (Task 8.3)
 *
 * @param {Array<{id: string, text: string, done: boolean}>} list - Task list.
 * @param {string} text - Text to look for (trimmed, case-insensitive).
 * @param {string} [excludeId] - Id to ignore during the comparison (the task being edited).
 * @returns {boolean} true when a duplicate exists.
 */
function hasDuplicateTask(list, text, excludeId) {
  if (!Array.isArray(list) || typeof text !== "string") {
    return false;
  }
  const target = text.trim().toLowerCase();
  if (target === "") {
    return false;
  }
  return list.some(
    (task) =>
      task.id !== excludeId &&
      typeof task.text === "string" &&
      task.text.trim().toLowerCase() === target
  );
}

/**
 * Add a task to the list. Pure and immutable: returns a NEW array, never
 * mutates the input. Rejects whitespace-only text and duplicates
 * (case-insensitive, trimmed) by returning the list unchanged.
 * New tasks start with done: false. (Requirements 3.1, 8.3)
 *
 * @param {Array<{id: string, text: string, done: boolean}>} list - Task list.
 * @param {string} text - Task text (will be trimmed).
 * @returns {Array<{id: string, text: string, done: boolean}>} New list with the task appended, or the same list when rejected.
 */
function addTask(list, text) {
  if (typeof text !== "string" || text.trim() === "") {
    return list;
  }
  if (hasDuplicateTask(list, text)) {
    return list;
  }
  const task = { id: generateId(), text: text.trim(), done: false };
  return [...list, task];
}

/**
 * Edit a task's text by id. Pure and immutable: returns a NEW array, never
 * mutates the input. Rejects whitespace-only text and edits that would
 * create a duplicate (case-insensitive, trimmed, excluding the task being
 * edited) by returning the list unchanged. Unknown id returns the list
 * unchanged. (Requirements 3.2, 3.4, 8.3)
 *
 * @param {Array<{id: string, text: string, done: boolean}>} list - Task list.
 * @param {string} id - Id of the task to edit.
 * @param {string} newText - New text (will be trimmed).
 * @returns {Array<{id: string, text: string, done: boolean}>} Updated list.
 */
function editTask(list, id, newText) {
  if (typeof newText !== "string" || newText.trim() === "") {
    return list;
  }
  if (hasDuplicateTask(list, newText, id)) {
    return list;
  }
  return list.map((task) =>
    task.id === id ? { ...task, text: newText.trim() } : task
  );
}

/**
 * Toggle a task's done flag by id. Pure and immutable: returns a NEW array,
 * never mutates the input. Unknown id returns the list unchanged.
 * (Requirements 3.3, 3.4)
 *
 * @param {Array<{id: string, text: string, done: boolean}>} list - Task list.
 * @param {string} id - Id of the task to toggle.
 * @returns {Array<{id: string, text: string, done: boolean}>} Updated list.
 */
function toggleTask(list, id) {
  return list.map((task) =>
    task.id === id ? { ...task, done: !task.done } : task
  );
}

/**
 * Delete a task by id, preserving the order of the remaining tasks. Pure and
 * immutable: returns a NEW array, never mutates the input. Unknown id
 * returns the list unchanged. (Requirements 3.2, 3.4)
 *
 * @param {Array<{id: string, text: string, done: boolean}>} list - Task list.
 * @param {string} id - Id of the task to delete.
 * @returns {Array<{id: string, text: string, done: boolean}>} Updated list.
 */
function deleteTask(list, id) {
  return list.filter((task) => task.id !== id);
}

// ---------------------------------------------------------------------------
// Quick link operations (pure)
// ---------------------------------------------------------------------------

/**
 * Add a quick link to the list. Pure and immutable: returns a NEW array,
 * never mutates the input. Rejects empty or whitespace-only name or url by
 * returning the list unchanged. (Requirements 4.3, 4.4)
 *
 * @param {Array<{id: string, name: string, url: string}>} list - Link list.
 * @param {string} name - Link name (will be trimmed).
 * @param {string} url - Link URL (will be trimmed).
 * @returns {Array<{id: string, name: string, url: string}>} New list with the link appended, or the same list when rejected.
 */
function addLink(list, name, url) {
  if (typeof name !== "string" || name.trim() === "") {
    return list;
  }
  if (typeof url !== "string" || url.trim() === "") {
    return list;
  }
  const link = { id: generateId(), name: name.trim(), url: url.trim() };
  return [...list, link];
}

/**
 * Delete a quick link by id, preserving the order of the remaining links.
 * Pure and immutable: returns a NEW array, never mutates the input. Unknown
 * id returns the list unchanged. (Requirements 4.3, 4.4)
 *
 * @param {Array<{id: string, name: string, url: string}>} list - Link list.
 * @param {string} id - Id of the link to delete.
 * @returns {Array<{id: string, name: string, url: string}>} Updated list.
 */
function deleteLink(list, id) {
  return list.filter((link) => link.id !== id);
}

/**
 * Normalize a URL. Pure: trims the input and prefixes `https://` when the
 * string does not already start with an http:// or https:// scheme
 * (case-insensitive). No further validation. (Requirement 4.3)
 *
 * @param {string} url - Raw URL string.
 * @returns {string} Normalized URL string.
 */
function normalizeUrl(url) {
  const trimmed = typeof url === "string" ? url.trim() : "";
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

// ---------------------------------------------------------------------------
// Storage wrapper
// ---------------------------------------------------------------------------

/**
 * Local storage keys for persisted state. (Requirements 3.5, 4.5)
 * @type {{ tasks: string, links: string }}
 */
const STORAGE_KEYS = {
  tasks: "focus-dashboard:tasks",
  links: "focus-dashboard:links",
  theme: "theme",
  name: "name",
};

/**
 * In-memory Map-backed shim used when localStorage is unavailable
 * (e.g. private-mode edge cases or sandboxed frames). (Requirement 5.3)
 *
 * @returns {{ getItem: Function, setItem: Function }} Minimal storage-like object.
 */
function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(String(key), String(value));
    },
  };
}

/**
 * Cached in-memory fallback so all save/load calls within a session share
 * the same Map when localStorage is unavailable. (Requirement 5.3)
 * @type {{ getItem: Function, setItem: Function } | null}
 */
let memoryStorage = null;

/**
 * Resolve a usable storage backend. Accessing globalThis.localStorage can
 * throw in some environments (private mode), so guard with try/catch and
 * fall back to a shared in-memory shim. (Requirement 5.3)
 *
 * @returns {{ getItem: Function, setItem: Function }} Storage backend.
 */
function resolveStorage() {
  try {
    const storage = globalThis.localStorage;
    if (storage !== undefined && storage !== null) {
      return storage;
    }
  } catch (error) {
    // fall through to in-memory storage
  }
  if (memoryStorage === null) {
    memoryStorage = createMemoryStorage();
  }
  return memoryStorage;
}

/**
 * Load a persisted list by key. Returns `[]` when the key is missing, the
 * JSON is malformed, or the parsed payload is not an array. Never throws.
 * (Requirements 3.5, 3.6, 3.7, 4.5, 4.6)
 *
 * @param {string} key - Storage key (see STORAGE_KEYS).
 * @returns {Array} Deserialized list, or `[]` on any failure.
 */
function loadList(key) {
  try {
    const raw = resolveStorage().getItem(key);
    if (raw === null || raw === undefined) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed;
  } catch (error) {
    return [];
  }
}

/**
 * Persist a list under the given key as JSON. Quota or access errors are
 * swallowed so the app keeps running. (Requirements 3.5, 4.5, 4.6)
 *
 * @param {string} key - Storage key (see STORAGE_KEYS).
 * @param {Array} list - List to serialize.
 * @returns {boolean} true when saved, false on failure.
 */
function saveList(key, list) {
  try {
    resolveStorage().setItem(key, JSON.stringify(list));
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Load the persisted user name. Returns the trimmed string, or "" when the
 * key is missing, empty, or storage is unavailable. Never throws.
 * (Task 8.2)
 *
 * @returns {string} The stored trimmed name, or "".
 */
function loadName() {
  try {
    const raw = resolveStorage().getItem(STORAGE_KEYS.name);
    return typeof raw === "string" ? raw.trim() : "";
  } catch (error) {
    return "";
  }
}

/**
 * Persist the trimmed user name under the name storage key.
 * (Task 8.2)
 *
 * @param {string} name - Name to store (will be trimmed).
 * @returns {boolean} true when saved, false on failure or blank name.
 */
function saveName(name) {
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (trimmed === "") {
    return false;
  }
  try {
    resolveStorage().setItem(STORAGE_KEYS.name, trimmed);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Pure mapping from a dark-state boolean to the persisted theme string
 * ("dark" / "light"). (Requirement: theme persistence, key `theme`)
 *
 * @param {boolean} isDark - Whether the dark theme is active.
 * @returns {"dark" | "light"} Theme name to persist.
 */
function themeName(isDark) {
  return isDark ? "dark" : "light";
}

/**
 * Pure mapping from a dark-state boolean to the toggle's aria label.
 * The label always names the mode the button will ACTIVATE on click.
 *
 * @param {boolean} isDark - Whether the dark theme is active.
 * @returns {string} "Activate dark mode" or "Activate light mode".
 */
function themeToggleLabel(isDark) {
  return isDark ? "Activate light mode" : "Activate dark mode";
}

// Export for unit testing (Node) without breaking browser usage.
if (typeof module !== "undefined" && typeof module.exports !== "undefined") {
  module.exports = {
    getGreeting,
    formatGreeting,
    createTimerState,
    startTimer,
    stopTimer,
    resetTimer,
    tick,
    generateId,
    hasDuplicateTask,
    addTask,
    editTask,
    toggleTask,
    deleteTask,
    addLink,
    deleteLink,
    normalizeUrl,
    themeName,
    themeToggleLabel,
    loadName,
    saveName,
    STORAGE_KEYS,
    loadList,
    saveList,
  };
}

// ---------------------------------------------------------------------------
// DOM wiring layer — added in later tasks
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// DOM wiring layer
// ---------------------------------------------------------------------------

/**
 * Pad a number to two digits, e.g. 5 -> "05". (Requirements 1.1, 2.1)
 *
 * @param {number} value - Number to pad.
 * @returns {string} Two-digit string.
 */
function pad2(value) {
  return String(value).padStart(2, "0");
}

/**
 * Format a remaining-seconds count as MM:SS, e.g. 1500 -> "25:00".
 * (Requirement 2.1)
 *
 * @param {number} remainingSeconds - Seconds remaining.
 * @returns {string} MM:SS display string.
 */
function formatTimerDisplay(remainingSeconds) {
  const safe = Math.max(0, Math.floor(remainingSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${pad2(minutes)}:${pad2(seconds)}`;
}

// --- Element references (Requirements 1.1, 2.1, 3.1, 4.1) ---
// Bound by bindDomElements() so the pure core stays importable in Node.
let greetingEl, clockEl, dateEl, timerDisplayEl;
let timerStartBtn, timerStopBtn, timerResetBtn;
let taskForm, taskInput, taskListEl, taskErrorEl;
let linkForm, linkNameInput, linkUrlInput, quickLinksEl;
let themeToggleBtn;
let nameChangeBtn;
let nameModal, nameForm, nameInput, nameErrorEl, nameTitle;

/**
 * Cache references to every widget element the wiring layer needs.
 * (Requirements 1.1, 2.1, 3.1, 4.1)
 */
function bindDomElements() {
  greetingEl = document.getElementById("greeting");
  clockEl = document.getElementById("clock");
  dateEl = document.getElementById("date");
  timerDisplayEl = document.getElementById("timer-display");
  timerStartBtn = document.getElementById("timer-start");
  timerStopBtn = document.getElementById("timer-stop");
  timerResetBtn = document.getElementById("timer-reset");
  taskForm = document.getElementById("task-form");
  taskInput = document.getElementById("task-input");
  taskListEl = document.getElementById("task-list");
  taskErrorEl = document.getElementById("task-error");
  linkForm = document.getElementById("link-form");
  linkNameInput = document.getElementById("link-name");
  linkUrlInput = document.getElementById("link-url");
  quickLinksEl = document.getElementById("quick-links");
  themeToggleBtn = document.getElementById("theme-toggle");
  nameChangeBtn = document.getElementById("name-change-btn");
  nameModal = document.getElementById("name-modal");
  nameForm = document.getElementById("name-form");
  nameInput = document.getElementById("name-input");
  nameErrorEl = document.getElementById("name-error");
  nameTitle = document.getElementById("name-modal-title");
}

// --- Mutable application state (values are replaced, never mutated in place) ---
let timerState = createTimerState();
let tasks = [];
let links = [];
let userName = "";

// ---------------------------------------------------------------------------
// 4.1 Greeting widget (Requirements 1.1–1.5)
// ---------------------------------------------------------------------------

/**
 * Render the clock (HH:MM), full date, and time-of-day greeting into the
 * header. (Requirements 1.1, 1.2, 1.3, 1.4, 1.5)
 */
function renderGreeting() {
  const now = new Date();
  clockEl.textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  dateEl.textContent = now.toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  greetingEl.textContent = formatGreeting(getGreeting(now.getHours()), userName);
}

// ---------------------------------------------------------------------------
// 4.2 Focus timer (Requirements 2.1–2.5)
// ---------------------------------------------------------------------------

/**
 * Render the MM:SS timer display from the current timer state.
 * (Requirements 2.1, 2.5)
 */
function renderTimer() {
  timerDisplayEl.textContent = formatTimerDisplay(timerState.remainingSeconds);
}

/**
 * Advance the timer by one second while it is running, then re-render.
 * Reaching zero displays 00:00 and the state machine stops the timer.
 * (Requirements 2.2, 2.5)
 */
function handleTick() {
  if (!timerState.running) {
    return;
  }
  timerState = tick(timerState);
  renderTimer();
}

// Timer buttons drive the pure state machine and re-render the display.
// (Requirements 2.2, 2.3, 2.4)
function wireTimer() {
  // One shared 1 s interval drives both the greeting refresh and the timer
  // tick; the tick only advances while the timer state is running.
  setInterval(() => {
    renderGreeting();
    handleTick();
  }, 1000);

  timerStartBtn.addEventListener("click", () => {
    timerState = startTimer(timerState);
    renderTimer();
  });

  timerStopBtn.addEventListener("click", () => {
    timerState = stopTimer(timerState);
    renderTimer();
  });

  timerResetBtn.addEventListener("click", () => {
    timerState = resetTimer(timerState);
    renderTimer();
  });
}

// ---------------------------------------------------------------------------
// 4.3 To-do list (Requirements 3.1–3.5, 6.2)
// ---------------------------------------------------------------------------

/**
 * Persist the current task list, then re-render it from state.
 * (Requirements 3.5, 6.2)
 */
function commitTasks() {
  saveList(STORAGE_KEYS.tasks, tasks);
  renderTaskList();
}

/**
 * Show the inline duplicate/invalid-task error message near the task form.
 * (Task 8.3)
 *
 * @param {string} message - Human-readable error text.
 */
function showTaskError(message) {
  if (!taskErrorEl) {
    return;
  }
  taskErrorEl.textContent = message;
  taskErrorEl.hidden = false;
}

/**
 * Hide the inline task error message. (Task 8.3)
 */
function clearTaskError() {
  if (!taskErrorEl) {
    return;
  }
  taskErrorEl.textContent = "";
  taskErrorEl.hidden = true;
}

/**
 * Create the DOM contents for one task row: checkbox, label, edit and
 * delete buttons. (Requirements 3.2, 3.3, 3.4)
 *
 * @param {{id: string, text: string, done: boolean}} task - Task to render.
 * @returns {HTMLLIElement} Populated list item.
 */
function createTaskRow(task) {
  const li = document.createElement("li");
  li.dataset.id = task.id;
  if (task.done) {
    li.classList.add("done");
  }

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = task.done;
  checkbox.id = `task-check-${task.id}`;
  checkbox.addEventListener("change", () => {
    tasks = toggleTask(tasks, task.id);
    commitTasks();
  });

  const label = document.createElement("label");
  label.htmlFor = checkbox.id;
  label.textContent = task.text;
  label.title = "Double-click to edit";
  label.addEventListener("dblclick", () => {
    beginTaskEdit(li, task);
  });

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "row-btn edit-btn";
  editBtn.textContent = "Edit";
  editBtn.setAttribute("aria-label", `Edit task: ${task.text}`);
  editBtn.addEventListener("click", () => {
    beginTaskEdit(li, task);
  });

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "row-btn delete-btn";
  deleteBtn.textContent = "Delete";
  deleteBtn.setAttribute("aria-label", `Delete task: ${task.text}`);
  deleteBtn.addEventListener("click", () => {
    tasks = deleteTask(tasks, task.id);
    commitTasks();
  });

  li.append(checkbox, label, editBtn, deleteBtn);
  return li;
}

/**
 * Replace a task row's label with an in-place text input. Enter or blur
 * saves the new text via editTask; Escape cancels. (Requirements 3.2, 3.4)
 *
 * @param {HTMLLIElement} li - Row to edit.
 * @param {{id: string, text: string, done: boolean}} task - Task being edited.
 */
function beginTaskEdit(li, task) {
  const label = li.querySelector("label");
  if (!label || li.querySelector("input[type='text']")) {
    return;
  }

  const input = document.createElement("input");
  input.type = "text";
  input.value = task.text;
  input.setAttribute("aria-label", "Edit task text");

  let finished = false;
  const finish = (save) => {
    if (finished) {
      return;
    }
    if (save) {
      // Editing must not create a duplicate of ANOTHER task (the task
      // being edited is excluded). (Task 8.3)
      if (hasDuplicateTask(tasks, input.value, task.id)) {
        showTaskError("That task is already on your list.");
        if (document.activeElement === input) {
          // Enter key: keep the edit open so the user can fix the text.
          return;
        }
        // Blur: cancel the edit, restore the original row.
        finished = true;
        commitTasks();
        return;
      }
      clearTaskError();
      tasks = editTask(tasks, task.id, input.value);
    }
    finished = true;
    commitTasks();
  };

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      finish(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    }
  });
  input.addEventListener("blur", () => {
    finish(true);
  });

  label.replaceWith(input);
  input.focus();
  input.select();
}

/**
 * Re-render the whole task list from state, without a page reload.
 * (Requirements 3.1, 6.2)
 */
function renderTaskList() {
  taskListEl.textContent = "";
  for (const task of tasks) {
    taskListEl.appendChild(createTaskRow(task));
  }
}

// Adding a task: form submit covers both the Enter key and the Add button.
// Duplicates (case-insensitive, trimmed) are rejected with an inline error;
// the input is kept so the user can adjust the text. (Requirements 3.1, 3.5, 8.3)
function wireTasks() {
  taskForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (hasDuplicateTask(tasks, taskInput.value)) {
      showTaskError("That task is already on your list.");
      return;
    }
    clearTaskError();
    tasks = addTask(tasks, taskInput.value);
    taskInput.value = "";
    commitTasks();
  });

  // Editing the input clears any stale error message. (Task 8.3)
  taskInput.addEventListener("input", clearTaskError);
}

// ---------------------------------------------------------------------------
// 4.4 Quick links (Requirements 4.1–4.4, 6.2)
// ---------------------------------------------------------------------------

/**
 * Persist the current link list, then re-render it from state.
 * (Requirements 4.5, 4.6, 6.2)
 */
function commitLinks() {
  saveList(STORAGE_KEYS.links, links);
  renderLinkList();
}

/**
 * Create the DOM contents for one quick-link row: an anchor styled as a
 * button that opens the normalized URL in a new tab, plus a remove
 * button. (Requirements 4.1, 4.2, 4.3, 4.4)
 *
 * @param {{id: string, name: string, url: string}} link - Link to render.
 * @returns {HTMLSpanElement} Populated row element.
 */
function createLinkRow(link) {
  const row = document.createElement("span");
  row.className = "link-row";
  row.dataset.id = link.id;

  const anchor = document.createElement("a");
  anchor.className = "link-btn";
  anchor.textContent = link.name;
  anchor.href = normalizeUrl(link.url);
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "row-btn remove-btn";
  removeBtn.textContent = "×";
  removeBtn.setAttribute("aria-label", `Remove link: ${link.name}`);
  removeBtn.addEventListener("click", () => {
    links = deleteLink(links, link.id);
    commitLinks();
  });

  row.append(anchor, removeBtn);
  return row;
}

/**
 * Re-render the quick-links container from state, without a page reload.
 * (Requirements 4.1, 6.2)
 */
function renderLinkList() {
  quickLinksEl.textContent = "";
  for (const link of links) {
    quickLinksEl.appendChild(createLinkRow(link));
  }
}

// Adding a link: form submit covers both the Enter key and the Add button.
// (Requirements 4.1, 4.3, 4.5)
function wireLinks() {
  linkForm.addEventListener("submit", (event) => {
    event.preventDefault();
    links = addLink(links, linkNameInput.value, linkUrlInput.value);
    linkNameInput.value = "";
    linkUrlInput.value = "";
    commitLinks();
  });
}

// ---------------------------------------------------------------------------
// 4.5 Theme toggle (Requirement: persist "light"/"dark" under key `theme`)
// ---------------------------------------------------------------------------

/**
 * Read whether the dark theme is currently active. The `dark` class on
 * <html> is the single source of truth (set pre-paint, toggled here).
 *
 * @returns {boolean} true when dark mode is active.
 */
function isDarkTheme() {
  return document.documentElement.classList.contains("dark");
}

/**
 * Sync the toggle's aria-pressed and aria-label with the active theme.
 * The label names the mode the button will activate on the next click.
 */
function updateThemeToggleAria() {
  const dark = isDarkTheme();
  themeToggleBtn.setAttribute("aria-pressed", String(dark));
  themeToggleBtn.setAttribute("aria-label", themeToggleLabel(dark));
}

/**
 * Flip the theme: toggle the `dark` class on <html>, persist the new
 * "light"/"dark" value under the `theme` storage key, and refresh aria.
 */
function toggleTheme() {
  const dark = !isDarkTheme();
  document.documentElement.classList.toggle("dark", dark);
  try {
    resolveStorage().setItem(STORAGE_KEYS.theme, themeName(dark));
  } catch (error) {
    /* storage unavailable: theme still toggles for this session */
  }
  updateThemeToggleAria();
}

/**
 * Attach the toggle's click handler and sync aria with the theme the
 * pre-paint script already applied on <html>.
 */
function wireTheme() {
  themeToggleBtn.addEventListener("click", toggleTheme);
  updateThemeToggleAria();
}

// ---------------------------------------------------------------------------
// 4.6 Name popup: first-visit ask and later edit (Task 8.2)
// ---------------------------------------------------------------------------

/**
 * Open the name modal, prefilled with the current name. Escape does not
 * dismiss it: the modal stays open until a non-empty name is saved, so the
 * greeting always has a name to use. (Task 8.2)
 *
 * @param {boolean} [isFirstVisit] - True when opened because no name is
 *   stored yet (title asks "What's your name?").
 */
function openNameModal(isFirstVisit) {
  nameTitle.textContent = isFirstVisit
    ? "Welcome! What's your name?"
    : "Change your name";
  nameInput.value = userName;
  nameErrorEl.hidden = true;
  nameModal.hidden = false;
  nameInput.focus();
  if (!isFirstVisit) {
    nameInput.select();
  }
}

/**
 * Close the name modal (after a successful save).
 */
function closeNameModal() {
  nameModal.hidden = true;
}

/**
 * Wire the name modal: the form saves a trimmed non-empty name to storage,
 * updates state, re-renders the greeting, and closes the modal. Empty
 * input shows an inline hint and keeps the modal open. The Change Name
 * button re-opens the modal prefilled. (Task 8.2)
 */
function wireNameModal() {
  nameForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = nameInput.value.trim();
    if (value === "") {
      nameErrorEl.textContent = "Please enter your name (it cannot be empty).";
      nameErrorEl.hidden = false;
      nameInput.focus();
      return;
    }
    nameErrorEl.hidden = true;
    userName = value;
    saveName(value);
    closeNameModal();
    renderGreeting();
  });

  // Typing clears the stale empty-name hint.
  nameInput.addEventListener("input", () => {
    nameErrorEl.hidden = true;
  });

  // Escape never dismisses the modal: keep it open until a name is saved.
  nameModal.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
    }
  });

  // The Change Name button (top-right cluster) re-opens the modal prefilled
  // with the current name. (Task 8.4)
  nameChangeBtn.addEventListener("click", () => {
    openNameModal(false);
  });
}

// ---------------------------------------------------------------------------
// 4.7 Initialization from Local Storage (Requirements 3.6, 3.7, 4.5, 4.6)
// ---------------------------------------------------------------------------

/**
 * Initialize the dashboard: load tasks and links from storage (empty lists
 * on missing or invalid data), set the initial timer state, attach all
 * event handlers, and render everything once. (Requirements 3.6, 3.7, 4.5, 4.6)
 */
function init() {
  bindDomElements();
  wireTimer();
  wireTasks();
  wireLinks();
  wireTheme();
  wireNameModal();
  tasks = loadList(STORAGE_KEYS.tasks);
  links = loadList(STORAGE_KEYS.links);
  userName = loadName();
  timerState = createTimerState();
  renderGreeting();
  renderTimer();
  renderTaskList();
  renderLinkList();
  // First visit (no stored name): ask for it. The modal stays open until a
  // non-empty name is saved. (Task 8.2)
  if (userName === "") {
    openNameModal(true);
  }
}

// Bootstrap only in a browser; Node imports the pure core via module.exports
// and never reaches this branch.
if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
}
