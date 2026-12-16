// Shared types. They mirror the tables in supabase/migrations/…_init.sql,
// so the demo store and the Supabase store hand the UI exactly the same shapes.

export type RoutineKind = 'check' | 'info' | 'task';
export type InfoSource = 'manual' | 'transit' | 'weather' | 'events';
export type Moment = 'morning' | 'day' | 'feierabend' | 'night';
export type Device = 'phone' | 'laptop' | 'desk' | 'voice';

/** "HH:MM" as stored in a Postgres `time` column (Postgres may add ":SS"). */
export type TimeOfDay = string;
/** "YYYY-MM-DD", the logical day (see features/routines/day.ts). */
export type DayString = string;

export interface Profile {
  id: string;
  timezone: string;
  day_start: TimeOfDay;
  home_stop: string | null;
  walk_minutes: number;
  desk_override: Moment | null;
}

export interface Routine {
  id: string;
  kind: RoutineKind;
  source: InfoSource | null;
  label: string;
  moment: Moment;
  window_start: TimeOfDay | null;
  window_end: TimeOfDay | null;
  remind_at: TimeOfDay | null;
  sort_order: number;
  active: boolean;
}

export interface LogEntry {
  id: string;
  routine_id: string;
  day: DayString;
  done_at: string; // ISO timestamp
  source_device: Device;
  added_later: boolean;
  created_at: string; // ISO timestamp, used for the 10-minute undo rule
}

export interface Task {
  id: string;
  title: string;
  day: DayString;
  done: boolean;
  done_at: string | null;
  created_at: string;
}

/** Everything a screen needs, loaded in one go. */
export interface Snapshot {
  profile: Profile;
  routines: Routine[];
  log: LogEntry[];
  tasks: Task[];
  /** Confirmations waiting to be sent because the device is offline. */
  pending: PendingConfirm[];
}

export interface PendingConfirm {
  routine_id: string;
  day: DayString;
  done_at: string;
  source_device: Device;
  added_later: boolean;
}

export type ConfirmResult =
  | { status: 'done'; entry: LogEntry }
  | { status: 'already'; entry: LogEntry }
  | { status: 'queued' };

/**
 * The one interface both data back ends implement.
 * Screens only talk to this, so they never know (or care) whether
 * they run in demo mode or against Supabase.
 */
export interface Store {
  readonly mode: 'demo' | 'live';
  load(today: DayString): Promise<Snapshot>;
  /** Calls onChange whenever data changed, on this device or another one. Returns an unsubscribe function. */
  subscribe(onChange: () => void): () => void;
  confirm(input: PendingConfirm): Promise<ConfirmResult>;
  undo(entryId: string): Promise<void>;
  addTask(title: string, day: DayString): Promise<void>;
  setTaskDone(taskId: string, done: boolean): Promise<void>;
  deleteTask(taskId: string): Promise<void>;
  updateProfile(patch: Partial<Omit<Profile, 'id'>>): Promise<void>;
  updateRoutine(routineId: string, patch: Partial<Pick<Routine, 'label' | 'window_start' | 'window_end' | 'active'>>): Promise<void>;
}
