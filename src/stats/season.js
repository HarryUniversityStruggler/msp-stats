// Season totals across saved matches (light: totals and percentages only;
// trends over time live in the laptop script).

import { CONFIG } from '../config.js';
import { activeEvents } from '../log.js';
import { isScore, kickoutWeWon, outcomeDef } from '../events.js';
import { ourScore, oppScore } from './score.js';
import { ratio } from './util.js';

// One match -> a one-line result.
export function matchResult(meta, log, cfg = CONFIG) {
  const us = ourScore(log, cfg);
  const them = oppScore(log, cfg);
  const result = us.total > them.total ? 'W' : us.total < them.total ? 'L' : 'D';
  return { us, them, result };
}

// matches: [{ meta, log }]. names: playerId -> display name.
export function seasonSummary(matches, names = new Map(), cfg = CONFIG) {
  const out = {
    played: matches.length, won: 0, drawn: 0, lost: 0,
    for: { goals: 0, points: 0, total: 0 }, against: { goals: 0, points: 0, total: 0 },
  };
  let attacks = 0; let scores = 0; let shots = 0;
  let koOurs = 0; let koOursKept = 0; let koTheirs = 0; let koTheirsWon = 0;
  const scorers = new Map();
  for (const { meta, log } of matches) {
    const r = matchResult(meta, log, cfg);
    out[{ W: 'won', D: 'drawn', L: 'lost' }[r.result]] += 1;
    for (const k of ['goals', 'points', 'total']) { out.for[k] += r.us[k]; out.against[k] += r.them[k]; }
    const evs = activeEvents(log);
    for (const ev of evs) {
      if (ev.type === 'attack') {
        attacks += 1;
        const def = outcomeDef('attack', ev.outcome);
        if (def?.shot) shots += 1;
        if (isScore(ev)) {
          scores += 1;
          const key = ev.playerId ?? (ev.player != null ? `#${ev.player}` : null);
          if (key) {
            const s = scorers.get(key) ?? { key, name: names.get(ev.playerId) ?? (ev.player != null ? `#${ev.player}` : '?'), goals: 0, points: 0, total: 0 };
            if (def.score === 'goal') s.goals += 1; else s.points += cfg.SCORE_VALUES[def.score];
            s.total += cfg.SCORE_VALUES[def.score];
            scorers.set(key, s);
          }
        }
      } else if (ev.type === 'kickout') {
        if (ev.team === 'ours') { koOurs += 1; if (outcomeDef('kickout', ev.outcome).won) koOursKept += 1; }
        else { koTheirs += 1; if (kickoutWeWon(ev)) koTheirsWon += 1; }
      }
    }
  }
  return {
    ...out,
    conversion: ratio(scores, attacks),
    shooting: ratio(scores, shots),
    kickoutsKept: ratio(koOursKept, koOurs),
    theirKickoutsWon: ratio(koTheirsWon, koTheirs),
    attacksPerGame: out.played ? Math.round((attacks / out.played) * 10) / 10 : null,
    scorers: [...scorers.values()].sort((a, b) => b.total - a.total || b.goals - a.goals).slice(0, 10),
  };
}
