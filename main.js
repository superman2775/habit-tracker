// Simple habit tracker with localStorage

const STORAGE_KEY = "steadyHabitsData_v1";

let state = loadState();

// ---- Models ----
function defaultState() {
  return {
    habits: [],
    history: [], // { habitId, date: "YYYY-MM-DD" }
    rewards: [],
    points: 0
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return {
      ...defaultState(),
      ...parsed,
      habits: parsed.habits || [],
      history: parsed.history || [],
      rewards: parsed.rewards || [],
      points: parsed.points || 0
    };
  } catch (e) {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// ---- Utilities ----

function todayISO() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function isoWeekDay(isoDate) {
  const d = new Date(isoDate + "T00:00:00");
  let day = d.getDay(); // 0-6, Sun=0
  // we want Mon(1) to Sun(7)
  if (day === 0) day = 7;
  return day;
}

function startOfWeekISO(dateIso) {
  const d = new Date(dateIso + "T00:00:00");
  const day = d.getDay() || 7; // 1-7
  d.setDate(d.getDate() - (day - 1));
  return d.toISOString().slice(0, 10);
}

function isSameDay(a, b) {
  return a === b;
}

function generateId() {
  return Math.random().toString(36).slice(2, 10);
}

// ---- Tabs ----

const tabButtons = document.querySelectorAll(".tab-button");
const tabPanels = document.querySelectorAll(".tab-panel");

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    tabButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    tabPanels.forEach((panel) => {
      panel.classList.toggle(
        "active",
        panel.id === "tab-" + tab
      );
    });
  });
});

// ---- Rendering helpers ----

function renderAll() {
  renderHabits();
  renderToday();
  renderWeek();
  renderRewards();
}

function renderHabits() {
  const list = document.getElementById("habit-list");
  list.innerHTML = "";
  if (state.habits.length === 0) {
    const p = document.createElement("p");
    p.className = "small-info";
    p.textContent = "No habits yet. Add one above.";
    list.appendChild(p);
    return;
  }

  state.habits.forEach((habit) => {
    const card = document.createElement("div");
    card.className = "card";

    const header = document.createElement("div");
    header.className = "card-header";

    const title = document.createElement("div");
    title.textContent = habit.name;

    const badge = document.createElement("span");
    badge.className = "badge";
    if (habit.type === "homework") badge.classList.add("badge-homework");
    if (habit.type === "study") badge.classList.add("badge-study");
    if (habit.type === "life") badge.classList.add("badge-life");
    badge.textContent = habit.type;

    header.appendChild(title);
    header.appendChild(badge);
    card.appendChild(header);

    const info = document.createElement("div");
    info.className = "small-text";
    info.textContent = `${habit.targetPerWeek}× per week · ${habit.pointsPerDay} pts/day`;
    card.appendChild(info);

    const delBtn = document.createElement("button");
    delBtn.className = "secondary danger";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => {
      if (confirm("Delete this habit and its history?")) {
        state.habits = state.habits.filter((h) => h.id !== habit.id);
        state.history = state.history.filter((h) => h.habitId !== habit.id);
        saveState();
        renderAll();
      }
    });

    const actions = document.createElement("div");
    actions.className = "reward-actions";
    actions.appendChild(delBtn);
    card.appendChild(actions);

    list.appendChild(card);
  });
}

function renderToday() {
  const today = todayISO();
  const weekStart = startOfWeekISO(today);

  const list = document.getElementById("today-list");
  const summary = document.getElementById("today-summary");
  list.innerHTML = "";

  if (state.habits.length === 0) {
    summary.textContent = "No habits yet. Add some in the Habits tab.";
    return;
  }

  let doneCount = 0;
  let totalCount = 0;

  state.habits.forEach((habit) => {
    totalCount++;

    const doneToday = state.history.some(
      (h) => h.habitId === habit.id && isSameDay(h.date, today)
    );
    if (doneToday) doneCount++;

    const completionsThisWeek = state.history.filter((h) => {
      if (h.habitId !== habit.id) return false;
      return h.date >= weekStart && h.date <= today;
    }).length;

    const streak = computeStreak(habit.id);

    const card = document.createElement("div");
    card.className = "card";

    const header = document.createElement("div");
    header.className = "card-header";

    const title = document.createElement("div");
    title.textContent = habit.name;

    const streakSpan = document.createElement("span");
    streakSpan.className = "streak";
    if (streak >= 3) streakSpan.classList.add("strong");
    streakSpan.textContent = streak > 0 ? `🔥 ${streak} day${streak === 1 ? "" : "s"}` : "No streak yet";

    header.appendChild(title);
    header.appendChild(streakSpan);
    card.appendChild(header);

    const progressRow = document.createElement("div");
    progressRow.className = "progress-row";

    const bar = document.createElement("div");
    bar.className = "progress-bar";
    const inner = document.createElement("div");
    inner.className = "progress-inner";
    const pct = Math.min(1, completionsThisWeek / habit.targetPerWeek) * 100;
    inner.style.width = pct.toFixed(0) + "%";
    bar.appendChild(inner);

    const label = document.createElement("span");
    label.textContent = `${completionsThisWeek}/${habit.targetPerWeek} this week`;

    progressRow.appendChild(bar);
    progressRow.appendChild(label);
    card.appendChild(progressRow);

    const actions = document.createElement("div");
    actions.className = "today-actions";

    const info = document.createElement("span");
    info.className = "small-text";
    info.textContent = doneToday ? "Good, that's done for today." : "Not done yet today.";

    const btn = document.createElement("button");
    btn.className = "primary";
    btn.textContent = doneToday ? "Done" : `Mark done (+${habit.pointsPerDay})`;
    btn.disabled = doneToday;
    btn.addEventListener("click", () => {
      if (doneToday) return;
      state.history.push({ habitId: habit.id, date: today });
      state.points += habit.pointsPerDay;
      saveState();
      renderAll();
    });

    actions.appendChild(info);
    actions.appendChild(btn);
    card.appendChild(actions);

    list.appendChild(card);
  });

  summary.innerHTML = `<strong>${doneCount}</strong> of <strong>${totalCount}</strong> habits done today.`;
}

function computeStreak(habitId) {
  const sorted = state.history
    .filter((h) => h.habitId === habitId)
    .map((h) => h.date)
    .sort();

  if (sorted.length === 0) return 0;

  const today = todayISO();
  if (!sorted.includes(today)) {
    return 0;
  }

  let streak = 1;
  let current = new Date(today + "T00:00:00");

  while (true) {
    current.setDate(current.getDate() - 1);
    const iso = current.toISOString().slice(0, 10);
    if (sorted.includes(iso)) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

function renderWeek() {
  const weekContainer = document.getElementById("week-list");
  weekContainer.innerHTML = "";

  if (state.habits.length === 0) {
    const p = document.createElement("p");
    p.className = "small-info";
    p.textContent = "No habits yet.";
    weekContainer.appendChild(p);
    return;
  }

  const today = todayISO();
  const weekStart = startOfWeekISO(today);
  const weekDates = [];
  const start = new Date(weekStart + "T00:00:00");
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    weekDates.push(d.toISOString().slice(0, 10));
  }
  const shortNames = ["M", "T", "W", "T", "F", "S", "S"];

  state.habits.forEach((habit) => {
    const row = document.createElement("div");
    row.className = "week-row";

    const header = document.createElement("div");
    header.className = "week-row-header";

    const title = document.createElement("span");
    title.textContent = habit.name;

    const info = document.createElement("span");
    info.className = "small-text";
    info.textContent = `${habit.targetPerWeek}×/week`;

    header.appendChild(title);
    header.appendChild(info);
    row.appendChild(header);

    const grid = document.createElement("div");
    grid.className = "week-grid";

    weekDates.forEach((dateIso, idx) => {
      const dayCell = document.createElement("div");
      dayCell.className = "week-day";

      const done = state.history.some(
        (h) => h.habitId === habit.id && h.date === dateIso
      );
      if (done) {
        dayCell.classList.add("done");
      }

      dayCell.textContent = shortNames[idx];
      grid.appendChild(dayCell);
    });

    row.appendChild(grid);
    weekContainer.appendChild(row);
  });
}

function renderRewards() {
  const pointsSpan = document.getElementById("points-total");
  pointsSpan.textContent = state.points.toString();

  const list = document.getElementById("reward-list");
  list.innerHTML = "";

  if (state.rewards.length === 0) {
    const p = document.createElement("p");
    p.className = "small-info";
    p.textContent = "No rewards yet. Add some above.";
    list.appendChild(p);
    return;
  }

  state.rewards.forEach((reward) => {
    const card = document.createElement("div");
    card.className = "card";

    const header = document.createElement("div");
    header.className = "card-header";

    const name = document.createElement("div");
    name.textContent = reward.name;

    const cost = document.createElement("div");
    cost.className = "small-text";
    cost.textContent = `${reward.cost} pts`;

    header.appendChild(name);
    header.appendChild(cost);
    card.appendChild(header);

    const actions = document.createElement("div");
    actions.className = "reward-actions";

    const useBtn = document.createElement("button");
    useBtn.className = "secondary";
    useBtn.textContent = "Use reward";
    useBtn.disabled = state.points < reward.cost;
    useBtn.addEventListener("click", () => {
      if (state.points < reward.cost) return;
      if (!confirm(`Use "${reward.name}" for ${reward.cost} points?`)) return;
      state.points -= reward.cost;
      saveState();
      renderAll();
    });

    const delBtn = document.createElement("button");
    delBtn.className = "secondary danger";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => {
      if (!confirm("Delete this reward?")) return;
      state.rewards = state.rewards.filter((r) => r.id !== reward.id);
      saveState();
      renderAll();
    });

    actions.appendChild(useBtn);
    actions.appendChild(delBtn);
    card.appendChild(actions);

    list.appendChild(card);
  });
}

// ---- Forms ----

document.getElementById("habit-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const nameEl = document.getElementById("habit-name");
  const typeEl = document.getElementById("habit-type");
  const targetEl = document.getElementById("habit-target");
  const pointsEl = document.getElementById("habit-points");

  const name = nameEl.value.trim();
  if (!name) return;
  const type = typeEl.value;
  const targetPerWeek = Math.max(1, Number(targetEl.value) || 1);
  const pointsPerDay = Math.max(1, Number(pointsEl.value) || 1);

  state.habits.push({
    id: generateId(),
    name,
    type,
    targetPerWeek,
    pointsPerDay
  });
  saveState();

  nameEl.value = "";
  targetEl.value = "5";
  pointsEl.value = "10";

  renderAll();
});

document.getElementById("reward-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const nameEl = document.getElementById("reward-name");
  const costEl = document.getElementById("reward-cost");

  const name = nameEl.value.trim();
  if (!name) return;
  const cost = Math.max(1, Number(costEl.value) || 1);

  state.rewards.push({
    id: generateId(),
    name,
    cost
  });
  saveState();

  nameEl.value = "";
  costEl.value = "";

  renderAll();
});

document.getElementById("reset-data").addEventListener("click", () => {
  if (!confirm("Reset all habits, history, rewards and points?")) return;
  state = defaultState();
  saveState();
  renderAll();
});

// ---- Init ----

renderAll();
