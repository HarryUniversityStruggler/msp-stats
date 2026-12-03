// Kickouts module: ours and theirs, with won/total per zone.

import { CONFIG } from '../config.js';
import { activeEvents, filterByHalf } from '../log.js';
import { kickoutWeWon, outcomeDef } from '../events.js';
import { kickoutZone, ZONE_DEPTHS, ZONE_WIDTHS } from '../pitch.js';
import { ratio } from './util.js';

// team: 'ours' or 'theirs'.
// kept = won by the kicking team (the usual "kickout win %").
// weWon = we ended up with the ball (what the map colours show).
export function kickoutSummary(log, team, half = 'all', cfg = CONFIG) {
  const kos = filterByHalf(activeEvents(log), half).filter((ev) => ev.type === 'kickout' && ev.team === team);
  const kept = kos.filter((ev) => outcomeDef('kickout', ev.outcome).won);
  const contest = (c) => kos.filter((ev) => outcomeDef('kickout', ev.outcome).contest === c).length;

  const zones = {};
  for (const d of ZONE_DEPTHS) for (const w of ZONE_WIDTHS) zones[`${d}-${w}`] = { weWon: 0, kept: 0, total: 0 };
  for (const ev of kos) {
    const z = kickoutZone(ev.x, ev.y, team, cfg);
    if (!z) continue;
    const cell = zones[`${z.depth}-${z.width}`];
    cell.total += 1;
    if (kickoutWeWon(ev)) cell.weWon += 1;
    if (outcomeDef('kickout', ev.outcome).won) cell.kept += 1;
  }

  return {
    total: kos.length,
    kept: ratio(kept.length, kos.length),
    weWon: ratio(kos.filter(kickoutWeWon).length, kos.length),
    clean: contest('clean'),
    break: contest('break'),
    out: contest('out'),
    zones,
  };
}
