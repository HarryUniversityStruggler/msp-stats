// Everything the manager report shows, worked out from the log.
// Pure: no drawing here, so it can be unit tested. pdf.js draws it.

import { CONFIG } from '../config.js';
import { activeEvents, filterByHalf, sortEvents } from '../log.js';
import { outcomeDef } from '../events.js';
import { halfLabel, matchMinute } from '../clock.js';
import { matchSummary, formatScore, shotList } from '../stats/index.js';
import { lineupEntry, shortName } from '../squad.js';
import { kickoutSummary } from '../stats/kickouts.js';
import { kickoutZone, distanceToGoal, beyondTwoPointArc } from '../pitch.js';
import { halfLengthMs } from '../clock.js';
import { ratio } from '../stats/util.js';
import { isShot, isScore } from '../events.js';

// Scorers: "Murphy 1-02 (0-01f)" style, sorted by total.
export function scorers(log, lineup = [], cfg = CONFIG) {
  const by = new Map();
  for (const ev of activeEvents(log)) {
    const kind = ev.type === 'attack' ? outcomeDef('attack', ev.outcome).score : null;
    if (!kind) continue;
    const key = ev.player ?? 'unknown';
    const row = by.get(key) ?? { player: ev.player, goals: 0, points: 0, freePoints: 0, freeGoals: 0 };
    if (kind === 'goal') { row.goals += 1; if (ev.fromFree) row.freeGoals += 1; }
    else { const v = cfg.SCORE_VALUES[kind]; row.points += v; if (ev.fromFree) row.freePoints += v; }
    by.set(key, row);
  }
  return [...by.values()]
    .map((r) => {
      const p = r.player == null ? null : lineupEntry(lineup, r.player);
      const name = r.player == null ? 'No player' : p ? `${shortName(p.name)} (${r.player})` : `#${r.player}`;
      const frees = r.freeGoals || r.freePoints ? ` (${r.freeGoals}-${String(r.freePoints).padStart(2, '0')}f)` : '';
      return { ...r, name, total: r.goals * cfg.SCORE_VALUES.goal + r.points, text: `${r.goals}-${String(r.points).padStart(2, '0')}${frees}` };
    })
    .sort((a, b) => b.total - a.total || b.goals - a.goals);
}

// stage: 'half' (half-time report) or 'full'.
export function buildReport(meta, log, stage, cfg = CONFIG) {
  const used = new Set(activeEvents(log).map((e) => e.half));
  const halves = [1, 2, 3, 4].filter((h) => (stage === 'half' ? h === 1 : h <= 2 || used.has(h)));
  const cols = halves.map((h) => ({ label: halfLabel(h), sum: matchSummary(log, meta.tracked, h, cfg) }));
  if (cols.length > 1) cols.push({ label: 'Total', sum: matchSummary(log, meta.tracked, 'all', cfg) });
  const total = matchSummary(log, meta.tracked, stage === 'half' ? 1 : 'all', cfg);
  const scope = stage === 'half' ? filterByHalf(log, 1) : log;

  const subs = sortEvents(activeEvents(log)).filter((e) => e.type === 'sub').map((e) => {
    const on = lineupEntry(meta.lineup, e.player);
    const off = lineupEntry(meta.lineup, e.offPlayer);
    return `${halfLabel(e.half).replace(' half', '')} ${matchMinute(e.timeMs)}'  ${on ? shortName(on.name) : `#${e.player}`} on for ${off ? shortName(off.name) : `#${e.offPlayer}`}${e.outcome === 'blood' ? ' (blood)' : ''}`;
  });

  return {
    us: cfg.TEAM_NAME,
    them: meta.opposition || 'Opposition',
    colours: meta.colours ?? { us: cfg.TEAM_COLOURS, them: cfg.OPP_COLOURS },
    title: `${cfg.TEAM_NAME} v ${meta.opposition || 'Opposition'}`,
    subtitle: [meta.competition, meta.venue, meta.date].filter(Boolean).join(' · '),
    stage: stage === 'half' ? 'Half time' : 'Full time',
    score: { us: formatScore(total.score.us), them: formatScore(total.score.them) },
    cols,
    total,
    tracked: meta.tracked,
    scorers: scorers(scope, meta.lineup, cfg),
    shots: shotList(scope),
    kickouts: {
      ours: filterByHalf(activeEvents(scope), 'all').filter((e) => e.type === 'kickout' && e.team === 'ours'),
      theirs: filterByHalf(activeEvents(scope), 'all').filter((e) => e.type === 'kickout' && e.team === 'theirs'),
    },
    subs,
  };
}

// ---------- page 1: kickouts ----------

// Who won the ball from restarts, both teams' point of view.
export function kickoutBattle(log, half = 'all', cfg = CONFIG) {
  const ours = kickoutSummary(log, 'ours', half, cfg);
  const theirs = kickoutSummary(log, 'theirs', half, cfg);
  const total = ours.total + theirs.total;
  const usWon = ours.kept.n + theirs.weWon.n;
  return {
    total,
    us: { taken: ours.total, kept: ours.kept, oppWon: theirs.weWon, totalWon: ratio(usWon, total), out: ours.out },
    them: { taken: theirs.total, kept: theirs.kept, oppWon: ratio(ours.total - ours.kept.n, ours.total), totalWon: ratio(total - usWon, total), out: theirs.out },
  };
}

// Own kickouts kept by distance (short / mid / long).
export function keptByDepth(log, team, half = 'all', cfg = CONFIG) {
  const out = { short: { n: 0, d: 0 }, mid: { n: 0, d: 0 }, long: { n: 0, d: 0 } };
  for (const ev of filterByHalf(activeEvents(log), half)) {
    if (ev.type !== 'kickout' || ev.team !== team) continue;
    const z = kickoutZone(ev.x, ev.y, team, cfg);
    if (!z) continue;
    out[z.depth].d += 1;
    if (outcomeDef('kickout', ev.outcome).won) out[z.depth].n += 1;
  }
  return out;
}

// ---------- page 2: shooting (MSP) ----------
export function shootingProfile(log, half = 'all', cfg = CONFIG) {
  const shots = filterByHalf(activeEvents(log), half).filter(isShot);
  const pts = (ev) => { const k = outcomeDef('attack', ev.outcome).score; return k ? cfg.SCORE_VALUES[k] : 0; };
  const placed = shots.filter((s) => s.x != null);
  const outside = placed.filter((s) => beyondTwoPointArc(s.x, s.y, cfg));
  const inside = placed.filter((s) => !beyondTwoPointArc(s.x, s.y, cfg));
  const band = (label, lo, hi) => {
    const b = placed.filter((s) => { const d = distanceToGoal(s.x, s.y, cfg); return d >= lo && d < hi; });
    return { label, ...ratio(b.filter(isScore).length, b.length), points: b.reduce((t, s) => t + pts(s), 0) };
  };
  const points = shots.reduce((t, s) => t + pts(s), 0);
  const count = (o) => shots.filter((s) => s.outcome === o).length;
  return {
    shots: shots.length,
    scores: shots.filter(isScore).length,
    points,
    accuracy: ratio(shots.filter(isScore).length, shots.length),
    ptsPerShot: shots.length ? points / shots.length : null,
    twoPointers: { n: count('two_point'), d: outside.length },
    inside: ratio(inside.filter(isScore).length, inside.length),
    outside: ratio(outside.filter(isScore).length, outside.length),
    wideShort: count('wide') + count('short'),
    blocked: count('blocked'),
    fromPlay: ratio(shots.filter((s) => !s.fromFree && isScore(s)).length, shots.filter((s) => !s.fromFree).length),
    fromFree: ratio(shots.filter((s) => s.fromFree && isScore(s)).length, shots.filter((s) => s.fromFree).length),
    bands: [band('Inside 20 m', 0, 20), band('20 to 40 m', 20, cfg.TWO_POINT_ARC_M), band('Beyond 40 m', cfg.TWO_POINT_ARC_M, Infinity)],
  };
}

// ---------- page 3: momentum ----------
// Running score in points for both teams on one continuous match clock.
// Each half starts where the previous one ended (including added time).
export function momentum(log, cfg = CONFIG) {
  const events = sortEvents(activeEvents(log));
  const halves = [...new Set(events.map((e) => e.half))].sort();
  const lastHalf = Math.max(1, ...halves);
  const offset = {};
  let t = 0;
  for (let h = 1; h <= lastHalf; h++) {
    offset[h] = t;
    const latest = Math.max(0, ...events.filter((e) => e.half === h).map((e) => e.timeMs));
    t += Math.max(halfLengthMs(h, cfg), latest);
  }
  const at = (e) => offset[e.half] + e.timeMs;
  const us = [{ t: 0, pts: 0 }];
  const them = [{ t: 0, pts: 0 }];
  const big = [];
  let u = 0;
  let o = 0;
  for (const e of events) {
    let kind = null;
    if (e.type === 'attack') kind = outcomeDef('attack', e.outcome).score;
    if (e.type === 'opp_score') kind = e.outcome;
    if (!kind) continue;
    const v = cfg.SCORE_VALUES[kind] * (e.type === 'opp_score' ? e.delta : 1);
    if (e.type === 'attack') { u += v; us.push({ t: at(e), pts: u }); } else { o += v; them.push({ t: at(e), pts: o }); }
    if (kind !== 'point' && v > 0) {
      big.push({ team: e.type === 'attack' ? 'us' : 'them', half: e.half, timeMs: e.timeMs, kind, player: e.type === 'attack' ? e.player : null, running: `${u}-${o}` });
    }
  }
  const halfMarks = Object.entries(offset).filter(([h]) => Number(h) > 1).map(([h, v]) => ({ half: Number(h), t: v }));
  return { us, them, end: t, halfMarks, big, final: { us: u, them: o } };
}
