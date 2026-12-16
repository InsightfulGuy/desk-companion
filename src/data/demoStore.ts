// Demo mode: everything lives in this browser's localStorage. No login, nothing sent to a server.
// All data is invented. Open "/" and "/desk?demo=1" in two tabs to see them sync:
// the browser's "storage" event tells other tabs when localStorage changed.

import type { ConfirmResult, DayString, LogEntry, PendingConfirm, Profile, Routine, Snapshot, Store, Task } from './types';

const KEY = 'desk-companion-demo-v1';

interface DemoData {
  profile: Profile;
  routines: Routine[];
  log: LogEntry[];
  tasks: Task[];
}

function seed(): DemoData {
  const routine = (r: Partial<Routine> & Pick<Routine, 'id' | 'kind' | 'label' | 'moment' | 'sort_order'>): Routine => ({
    source: 'manual', window_start: null, window_end: null, remind_at: null, active: true, ...r,
  });
  return {
    profile: {
      id: 'demo-user',
      timezone: 'Europe/Zurich',
      day_start: '04:00',
      home_stop: 'Zürich, Bahnhofplatz/HB', // invented example stop, change it in Settings
      walk_minutes: 6,
      desk_override: null,
    },
    routines: [
      routine({ id: 'r-morning', kind: 'check', label: 'Morning dose (sample)', moment: 'morning', window_start: '05:00', window_end: '10:00', sort_order: 1 }),
      routine({ id: 'r-evening', kind: 'check', label: 'Evening dose (sample)', moment: 'feierabend', window_start: '17:00', window_end: '22:00', sort_order: 2 }),
      routine({ id: 'r-tram-am', kind: 'info', source: 'transit', label: 'Next tram', moment: 'morning', sort_order: 3 }),
      routine({ id: 'r-weather', kind: 'info', source: 'weather', label: 'Weather', moment: 'morning', sort_order: 4 }),
      routine({ id: 'r-tram-pm', kind: 'info', source: 'transit', label: 'Next tram', moment: 'feierabend', sort_order: 5 }),
    ],
    log: [],
    tasks: [],
  };
}

function read(): DemoData {
  const raw = localStorage.getItem(KEY);
  if (!raw) return seed();
  try {
    return JSON.parse(raw) as DemoData;
  } catch {
    return seed();
  }
}

function write(data: DemoData): void {
  localStorage.setItem(KEY, JSON.stringify(data));
  // The "storage" event only reaches OTHER tabs, so notify this tab ourselves.
  listeners.forEach((fn) => fn());
}

const listeners = new Set<() => void>();
const id = () => crypto.randomUUID();
const sampleTasks = ['Reply to the sample email', 'Buy sample groceries', 'Sketch three desk ideas'];

export const demoStore: Store = {
  mode: 'demo',

  async load(today: DayString): Promise<Snapshot> {
    const data = read();
    // First visit of the day: add invented tasks so the demo never looks empty.
    if (!data.tasks.some((t) => t.day === today)) {
      data.tasks.push(...sampleTasks.map((title) => ({ id: id(), title, day: today, done: false, done_at: null, created_at: new Date().toISOString() })));
      localStorage.setItem(KEY, JSON.stringify(data));
    }
    return { ...data, tasks: data.tasks.filter((t) => t.day === today), pending: [] };
  },

  subscribe(onChange) {
    const onStorage = (e: StorageEvent) => e.key === KEY && onChange();
    window.addEventListener('storage', onStorage);
    listeners.add(onChange);
    return () => {
      window.removeEventListener('storage', onStorage);
      listeners.delete(onChange);
    };
  },

  async confirm(input: PendingConfirm): Promise<ConfirmResult> {
    const data = read();
    // Same rule as the UNIQUE constraint in the database: one entry per routine per day.
    const existing = data.log.find((e) => e.routine_id === input.routine_id && e.day === input.day);
    if (existing) return { status: 'already', entry: existing };
    const entry: LogEntry = { id: id(), created_at: new Date().toISOString(), ...input };
    data.log.push(entry);
    write(data);
    return { status: 'done', entry };
  },

  async undo(entryId) {
    const data = read();
    data.log = data.log.filter((e) => e.id !== entryId);
    write(data);
  },

  async addTask(title, day) {
    const data = read();
    data.tasks.push({ id: id(), title, day, done: false, done_at: null, created_at: new Date().toISOString() });
    write(data);
  },

  async setTaskDone(taskId, done) {
    const data = read();
    data.tasks = data.tasks.map((t) => (t.id === taskId ? { ...t, done, done_at: done ? new Date().toISOString() : null } : t));
    write(data);
  },

  async deleteTask(taskId) {
    const data = read();
    data.tasks = data.tasks.filter((t) => t.id !== taskId);
    write(data);
  },

  async updateProfile(patch) {
    const data = read();
    data.profile = { ...data.profile, ...patch };
    write(data);
  },

  async updateRoutine(routineId, patch) {
    const data = read();
    data.routines = data.routines.map((r) => (r.id === routineId ? { ...r, ...patch } : r));
    write(data);
  },
};

/** Start the demo over with fresh invented data. */
export function resetDemo(): void {
  localStorage.removeItem(KEY);
  listeners.forEach((fn) => fn());
}
