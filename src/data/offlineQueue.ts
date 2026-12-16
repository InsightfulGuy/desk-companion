// Offline queue: confirmations made without internet are kept in localStorage
// and sent as soon as the device is online again. The UI says "will sync" meanwhile.

import type { PendingConfirm } from './types';

const KEY = 'desk-companion-pending-v1';

export function readQueue(): PendingConfirm[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as PendingConfirm[];
  } catch {
    return [];
  }
}

export function enqueue(item: PendingConfirm): void {
  const queue = readQueue();
  // Never queue the same routine twice for the same day.
  if (!queue.some((q) => q.routine_id === item.routine_id && q.day === item.day)) {
    localStorage.setItem(KEY, JSON.stringify([...queue, item]));
  }
}

export function replaceQueue(items: PendingConfirm[]): void {
  localStorage.setItem(KEY, JSON.stringify(items));
}
