// Squad long list and the match-day team picked from it.
// Pure functions only: the screen and storage live elsewhere.

import { activeEvents, sortEvents } from './log.js';

// Player buttons are laid out like the team sheet, top to bottom.
export const FORMATION_ROWS = [[1], [2, 3, 4], [5, 6, 7], [8, 9], [10, 11, 12], [13, 14, 15]];

const POSITIONS = /^(gk|fb|hb|mf|mid|hf|ff|def|fwd|cb|wb|cf|sub)$/i;

// Turn pasted or imported text into players. One player per line, e.g.
//   "14, Sean Murphy, FF"   or   "Sean Murphy\t14"   or just   "Sean Murphy"
// A header line (one containing the word "name") is skipped.
export function parseSquadText(text) {
  const players = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const parts = raw.split(/[,\t;]/).map((p) => p.trim()).filter(Boolean);
    if (!parts.length || parts.some((p) => /^name$/i.test(p))) continue;
    const numPart = parts.find((p) => /^\d{1,2}$/.test(p));
    const posPart = parts.find((p) => p !== numPart && POSITIONS.test(p));
    const name = parts.filter((p) => p !== numPart && p !== posPart).join(' ').replace(/\s+/g, ' ');
    if (!name) continue;
    players.push({ name, number: numPart ? Number(numPart) : null, position: posPart ? posPart.toUpperCase() : '' });
  }
  return players;
}

// Add new players to the squad. A player with the same name (ignoring case)
// is updated rather than duplicated. newId() gives ids for new players.
export function mergeSquad(squad, incoming, newId) {
  const out = squad.map((p) => ({ ...p }));
  for (const inc of incoming) {
    const hit = out.find((p) => p.name.toLowerCase() === inc.name.toLowerCase());
    if (hit) {
      if (inc.number != null) hit.number = inc.number;
      if (inc.position) hit.position = inc.position;
    } else {
      out.push({ id: newId(), name: inc.name, number: inc.number ?? null, position: inc.position ?? '' });
    }
  }
  return sortSquad(out);
}

export function sortSquad(squad) {
  return [...squad].sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name));
}

export function squadToCsv(squad) {
  const cell = (v) => (/[",\n]/.test(String(v ?? '')) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ''));
  return ['number,name,position', ...sortSquad(squad).map((p) => [p.number, p.name, p.position].map(cell).join(','))].join('\n') + '\n';
}

// "Sean Murphy" -> "Murphy". Used on the small player buttons.
// "Eoin Bosco Ryan" -> "Ryan E." (for the player buttons)
export function surnameInitial(name) {
  const parts = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] ?? '';
  return `${parts.at(-1)} ${parts[0][0].toUpperCase()}.`;
}

export function shortName(name) {
  const parts = String(name ?? '').trim().split(/\s+/);
  return parts.length > 1 ? parts[parts.length - 1] : parts[0] ?? '';
}

// picks: { playerId: { role: 'start'|'sub'|'out', number } }
// Returns the match-day lineup: starters first, then subs, each by number.
export function buildLineup(squad, picks) {
  return squad
    .filter((p) => picks[p.id] && picks[p.id].role !== 'out')
    .map((p) => ({ playerId: p.id, name: p.name, position: p.position, number: picks[p.id].number ?? p.number ?? null, role: picks[p.id].role }))
    .sort((a, b) => (a.role === b.role ? 0 : a.role === 'start' ? -1 : 1) || (a.number ?? 999) - (b.number ?? 999));
}

// Problems that stop a match starting (each number must point to one player).
export function lineupProblems(lineup) {
  const problems = [];
  const missing = lineup.filter((p) => p.number == null || Number.isNaN(p.number));
  if (missing.length) problems.push(`No number for ${missing.map((p) => p.name).join(', ')}`);
  const seen = new Map();
  for (const p of lineup) {
    if (p.number == null) continue;
    if (seen.has(p.number)) problems.push(`#${p.number} is given to ${seen.get(p.number)} and ${p.name}`);
    else seen.set(p.number, p.name);
  }
  return problems;
}

export function lineupEntry(lineup, number) {
  return (lineup ?? []).find((p) => p.number === number) ?? null;
}

// The 15 starting positions. A starter wearing 1-15 takes that position;
// anyone else fills the first free position.
export function startingSlots(lineup) {
  const slots = Array(15).fill(null);
  const starters = (lineup ?? []).filter((p) => p.role === 'start').sort((a, b) => (a.number ?? 999) - (b.number ?? 999));
  const rest = [];
  for (const p of starters) {
    if (p.number >= 1 && p.number <= 15 && !slots[p.number - 1]) slots[p.number - 1] = p;
    else rest.push(p);
  }
  for (const p of rest) {
    const i = slots.indexOf(null);
    if (i >= 0) slots[i] = p;
  }
  return slots;
}

// Who is on the pitch now: start from the starting 15 and replay every sub
// in the log. The sub takes the position of the player who went off.
// Undoing or deleting a sub event puts the player straight back.
export function fieldState(lineup, log) {
  const slots = startingSlots(lineup);
  const byId = new Map((lineup ?? []).map((p) => [p.playerId, p]));
  for (const ev of sortEvents(activeEvents(log)).filter((e) => e.type === 'sub')) {
    const i = slots.findIndex((p) => p && p.playerId === ev.offPlayerId);
    const on = byId.get(ev.playerId);
    if (i >= 0 && on) slots[i] = on;
  }
  const onField = new Set(slots.filter(Boolean).map((p) => p.playerId));
  const bench = (lineup ?? []).filter((p) => !onField.has(p.playerId));
  return { slots, bench };
}
