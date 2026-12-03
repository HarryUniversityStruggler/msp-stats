// Small shared helpers for the stat modules.

// Percentage as a whole number, or null when there is nothing to divide by
// (so the screen shows "–" instead of a misleading 0%).
export function pct(n, d) {
  return d > 0 ? Math.round((100 * n) / d) : null;
}

export function ratio(n, d) {
  return { n, d, pct: pct(n, d) };
}
