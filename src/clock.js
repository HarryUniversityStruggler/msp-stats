// Match clock, stored as timestamps so it survives the app closing.
// elapsed = time banked before the last start + (now - startedAt) while running.
// Every function takes `now` so it can be tested without waiting.

import { CONFIG } from './config.js';

export const HALVES = [
  { half: 1, label: '1st half' },
  { half: 2, label: '2nd half' },
  { half: 3, label: 'ET 1st' },
  { half: 4, label: 'ET 2nd' },
];

export function newClock() {
  return { half: 1, runningSince: null, bankedMs: 0 };
}

export function isRunning(c) {
  return c.runningSince != null;
}

export function elapsedMs(c, now) {
  return Math.max(0, c.bankedMs + (isRunning(c) ? now - c.runningSince : 0));
}

export function start(c, now) {
  return isRunning(c) ? c : { ...c, runningSince: now };
}

export function stop(c, now) {
  return isRunning(c) ? { ...c, bankedMs: elapsedMs(c, now), runningSince: null } : c;
}

// ±1 minute to match the referee's watch.
export function nudge(c, deltaMs, now) {
  const target = Math.max(0, elapsedMs(c, now) + deltaMs);
  return { ...c, bankedMs: target - (isRunning(c) ? now - c.runningSince : 0) };
}

export function nextHalf(c) {
  return { half: Math.min(c.half + 1, HALVES.length), runningSince: null, bankedMs: 0 };
}

export function halfLabel(half) {
  return HALVES.find((h) => h.half === half)?.label ?? `Half ${half}`;
}

export function halfLengthMs(half, cfg = CONFIG) {
  return (half <= 2 ? cfg.HALF_LENGTH_MIN : cfg.EXTRA_TIME_HALF_MIN) * 60000;
}

// "23:15", or "35:00 +2:10" once past the end of the half.
export function formatClock(ms, half, cfg = CONFIG) {
  const len = halfLengthMs(half, cfg);
  const fmt = (t) => {
    const s = Math.floor(t / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  return ms > len ? `${fmt(len)} +${fmt(ms - len)}` : fmt(ms);
}

// Minute shown in lists and the CSV, e.g. 23 or "35+2".
export function matchMinute(ms) {
  return Math.floor(ms / 60000);
}
