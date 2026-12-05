// Pick-lists (opposition teams, venues): pure helpers, tested.

const norm = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');
const key = (s) => norm(s).toLowerCase();

// Add a name if it's new (case-insensitive), keep the list sorted.
export function addToList(items, name) {
  const n = norm(name);
  if (!n || items.some((x) => key(x) === key(n))) return items;
  return [...items, n].sort((a, b) => a.localeCompare(b));
}

export function removeFromList(items, name) {
  return items.filter((x) => key(x) !== key(name));
}

// Matches for what's typed: starts-with first, then contains (any word).
export function searchList(items, q) {
  const k = key(q);
  if (!k) return items;
  const starts = items.filter((x) => key(x).startsWith(k) || key(x).split(' ').some((w) => w.startsWith(k)));
  const rest = items.filter((x) => !starts.includes(x) && key(x).includes(k));
  return [...starts, ...rest];
}

export const isListed = (items, name) => items.some((x) => key(x) === key(name));
