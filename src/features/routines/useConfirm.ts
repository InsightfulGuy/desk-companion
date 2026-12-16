// One place for "confirm a check", shared by the desk and the phone/laptop view.
// Handles the three outcomes and turns them into one short sentence of feedback.

import { useState } from 'react';
import { errorText } from '../../data/useToday';
import type { Device, Routine, Snapshot, Store } from '../../data/types';
import { clockTime, isoForClockTime } from './day';

export function useConfirm(store: Store, snapshot: Snapshot | null, day: string) {
  const [message, setMessage] = useState<string | null>(null);

  const say = (text: string) => {
    setMessage(text);
    setTimeout(() => setMessage((m) => (m === text ? null : m)), 5000);
  };

  async function confirm(routine: Routine, device: Device, laterTime?: string) {
    if (!snapshot) return;
    const { timezone, day_start } = snapshot.profile;
    try {
      const result = await store.confirm({
        routine_id: routine.id,
        day,
        done_at: laterTime ? isoForClockTime(day, laterTime, timezone, day_start) : new Date().toISOString(),
        source_device: device,
        added_later: Boolean(laterTime),
      });
      if (result.status === 'done') say(`${routine.label}: marked at ${clockTime(result.entry.done_at, timezone)}`);
      if (result.status === 'already') say(`Already marked at ${clockTime(result.entry.done_at, timezone)}`);
      if (result.status === 'queued') say(`${routine.label}: saved, will sync when online`);
    } catch (e) {
      say(`Could not save: ${errorText(e)}`);
    }
  }

  async function undo(entryId: string) {
    try {
      await store.undo(entryId);
      say('Undone');
    } catch (e) {
      say(`Could not undo: ${errorText(e)}`);
    }
  }

  return { confirm, undo, message };
}

/** Rough guess which kind of device this is, stored with each confirmation. */
export function thisDevice(): Device {
  return window.matchMedia('(pointer: coarse)').matches ? 'phone' : 'laptop';
}
