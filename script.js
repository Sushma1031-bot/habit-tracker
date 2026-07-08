// ---------- Data Layer ----------
const STORAGE_KEY = 'habitTrackerData';

function loadHabits() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveHabits(habits) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
}

function formatDate(date) {
  // returns YYYY-MM-DD in local time
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function todayStr() {
  return formatDate(new Date());
}

// ---------- State ----------
let habits = loadHabits();
let activeHabitId = habits.length ? habits[0].id : null;

// ---------- DOM References ----------
const habitListEl = document.getElementById('habit-list');
const habitDetailEl = document.getElementById('habit-detail');
const emptyStateEl = document.getElementById('empty-state');
const form = document.getElementById('add-habit-form');
const input = document.getElementById('habit-input');
const cardTemplate = document.getElementById('habit-card-template');

// ---------- Streak Calculation ----------
function calculateStreak(habit) {
  const completed = new Set(habit.completedDates);
  let streak = 0;
  let cursor = new Date();
  
  // If today isn't done yet, start checking from yesterday
  // so an unbroken streak up to yesterday still counts.
  if (!completed.has(formatDate(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (completed.has(formatDate(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function calculateBestStreak(habit) {
  const dates = [...habit.completedDates].sort();
  if (dates.length === 0) return 0;

  let best = 1;
  let current = 1;

  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(dates[i - 1]);
    const curr = new Date(dates[i]);
    const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      current++;
    } else if (diffDays > 1) {
      current = 1;
    }
    best = Math.max(best, current);
  }
  return best;
}

// ---------- Rendering ----------
function render() {
  renderHabitList();
  renderHabitDetail();
}

function renderHabitList() {
  habitListEl.innerHTML = '';
  habits.forEach(habit => {
    const node = cardTemplate.content.cloneNode(true);
    const card = node.querySelector('.habit-card');
    card.dataset.id = habit.id;
    if (habit.id === activeHabitId) card.classList.add('active');

    node.querySelector('.habit-name').textContent = habit.name;
    const streak = calculateStreak(habit);
    node.querySelector('.habit-streak').textContent =
      streak > 0 ? `🔥 ${streak} day streak` : 'No streak yet';

    const toggleBtn = node.querySelector('.toggle-today-btn');
    const doneToday = habit.completedDates.includes(todayStr());
    if (doneToday) toggleBtn.classList.add('done');

    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleDate(habit.id, todayStr());
    });

    node.querySelector('.delete-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteHabit(habit.id);
    });

    card.addEventListener('click', () => {
      activeHabitId = habit.id;
      render();
    });

    habitListEl.appendChild(node);
  });
}

function renderHabitDetail() {
  const habit = habits.find(h => h.id === activeHabitId);

  if (!habit) {
    habitDetailEl.innerHTML = '';
    habitDetailEl.appendChild(emptyStateEl);
    return;
  }

  const streak = calculateStreak(habit);
  const best = calculateBestStreak(habit);
  const totalDone = habit.completedDates.length;

  habitDetailEl.innerHTML = `
    <div class="detail-header">
      <h2>${escapeHtml(habit.name)}</h2>
    </div>
    <div class="detail-stats">
      <div><strong>${streak}</strong>Current Streak</div>
      <div><strong>${best}</strong>Best Streak</div>
      <div><strong>${totalDone}</strong>Total Completed</div>
    </div>
    <div class="calendar-grid" id="calendar-grid"></div>
  `;

  const grid = document.getElementById('calendar-grid');
  const completedSet = new Set(habit.completedDates);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Build last 30 days, oldest first
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    days.push(d);
  }

  days.forEach(day => {
    const dateStr = formatDate(day);
    const cell = document.createElement('div');
    cell.className = 'day-cell';
    if (completedSet.has(dateStr)) cell.classList.add('completed');
    if (day > today) cell.classList.add('future');

    const weekday = day.toLocaleDateString('en-US', { weekday: 'short' });
    cell.innerHTML = `
      <span class="date-num">${day.getDate()}</span>
      <span class="date-label">${weekday}</span>
    `;

    if (day <= today) {
      cell.addEventListener('click', () => toggleDate(habit.id, dateStr));
    }

    grid.appendChild(cell);
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ---------- Actions ----------
function addHabit(name) {
  const habit = {
    id: Date.now().toString(),
    name: name.trim(),
    createdDate: todayStr(),
    completedDates: []
  };
  habits.push(habit);
  activeHabitId = habit.id;
  saveHabits(habits);
  render();
}

function deleteHabit(id) {
  if (!confirm('Delete this habit and all its progress?')) return;
  habits = habits.filter(h => h.id !== id);
  if (activeHabitId === id) {
    activeHabitId = habits.length ? habits[0].id : null;
  }
  saveHabits(habits);
  render();
}

function toggleDate(habitId, dateStr) {
  const habit = habits.find(h => h.id === habitId);
  if (!habit) return;

  const idx = habit.completedDates.indexOf(dateStr);
  if (idx === -1) {
    habit.completedDates.push(dateStr);
  } else {
    habit.completedDates.splice(idx, 1);
  }
  saveHabits(habits);
  render();
}

// ---------- Events ----------
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const value = input.value.trim();
  if (!value) return;
  addHabit(value);
  input.value = '';
});

// ---------- Init ----------
render();