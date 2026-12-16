// Live mode: data in Supabase (Postgres). Realtime pushes every change to all
// open devices, which is how phone, laptop and desk stay in sync.

import type { SupabaseClient } from '@supabase/supabase-js';
import { enqueue, readQueue, replaceQueue } from './offlineQueue';
import type { ConfirmResult, DayString, LogEntry, PendingConfirm, Profile, Routine, Snapshot, Store, Task } from './types';

/** Postgres error code for "unique constraint violated": the check was already confirmed. */
const UNIQUE_VIOLATION = '23505';

/** Thrown when the request never reached the database (no network). */
class OfflineError extends Error {}

export function createSupabaseStore(db: SupabaseClient, userId: string): Store {
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((fn) => fn());

  async function existingEntry(input: PendingConfirm): Promise<LogEntry | null> {
    const { data } = await db.from('routine_log').select('*').eq('routine_id', input.routine_id).eq('day', input.day).maybeSingle();
    return (data as LogEntry | null) ?? null;
  }

  async function send(input: PendingConfirm): Promise<ConfirmResult> {
    const { data, error } = await db.from('routine_log').insert({ ...input, user_id: userId }).select().single();
    if (!error) return { status: 'done', entry: data as LogEntry };
    if (error.code === UNIQUE_VIOLATION) {
      // Another device was faster. The first timestamp wins, everyone shows it.
      const entry = await existingEntry(input);
      if (entry) return { status: 'already', entry };
    }
    // Errors from Postgres carry a code. No code means the request never arrived.
    if (!error.code) throw new OfflineError(error.message);
    throw error;
  }

  /** Sends queued offline confirmations. Called on load and when the browser comes back online. */
  async function flushQueue(): Promise<void> {
    const queue = readQueue();
    if (queue.length === 0 || !navigator.onLine) return;
    const stillPending: PendingConfirm[] = [];
    for (const item of queue) {
      try {
        await send(item);
      } catch {
        stillPending.push(item);
      }
    }
    replaceQueue(stillPending);
    if (stillPending.length !== queue.length) notify();
  }

  window.addEventListener('online', () => void flushQueue());

  return {
    mode: 'live',

    async load(today: DayString): Promise<Snapshot> {
      await flushQueue();
      // Load yesterday too, so a check confirmed just after midnight still shows correctly.
      const yesterday = new Date(Date.parse(today) - 86_400_000).toISOString().slice(0, 10);
      const [profile, routines, log, tasks] = await Promise.all([
        db.from('profiles').select('*').eq('id', userId).single(),
        db.from('routines').select('*').eq('active', true).order('sort_order'),
        db.from('routine_log').select('*').in('day', [yesterday, today]),
        db.from('tasks').select('*').eq('day', today).order('created_at'),
      ]);
      const failed = profile.error ?? routines.error ?? log.error ?? tasks.error;
      if (failed) throw failed;
      return {
        profile: profile.data as Profile,
        routines: routines.data as Routine[],
        log: log.data as LogEntry[],
        tasks: tasks.data as Task[],
        pending: readQueue(),
      };
    },

    subscribe(onChange) {
      listeners.add(onChange);
      // One channel listening to all four tables. Any change → reload.
      // Simple on purpose: RLS still decides what the reload may see.
      const channel = db.channel(`desk-companion-${userId}`);
      for (const table of ['profiles', 'routines', 'routine_log', 'tasks']) {
        channel.on('postgres_changes', { event: '*', schema: 'public', table }, onChange);
      }
      channel.subscribe();
      return () => {
        listeners.delete(onChange);
        void db.removeChannel(channel);
      };
    },

    async confirm(input) {
      if (!navigator.onLine) {
        enqueue(input);
        notify();
        return { status: 'queued' };
      }
      try {
        return await send(input);
      } catch (error) {
        // A network failure while "online": keep it rather than lose it.
        if (error instanceof OfflineError) {
          enqueue(input);
          notify();
          return { status: 'queued' };
        }
        throw error;
      }
    },

    async undo(entryId) {
      // The delete policy only allows this within 10 minutes of confirming.
      const { error } = await db.from('routine_log').delete().eq('id', entryId);
      if (error) throw error;
    },

    async addTask(title, day) {
      const { error } = await db.from('tasks').insert({ title, day, user_id: userId });
      if (error) throw error;
    },

    async setTaskDone(taskId, done) {
      const { error } = await db.from('tasks').update({ done, done_at: done ? new Date().toISOString() : null }).eq('id', taskId);
      if (error) throw error;
    },

    async deleteTask(taskId) {
      const { error } = await db.from('tasks').delete().eq('id', taskId);
      if (error) throw error;
    },

    async updateProfile(patch) {
      const { error } = await db.from('profiles').update(patch).eq('id', userId);
      if (error) throw error;
    },

    async updateRoutine(routineId, patch) {
      const { error } = await db.from('routines').update(patch).eq('id', routineId);
      if (error) throw error;
    },
  };
}
