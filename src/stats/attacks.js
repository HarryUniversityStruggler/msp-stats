// Attacks module: how many attacks, and how they ended.

import { activeEvents } from '../log.js';
import { EVENT_TYPES, isScore, isShot } from '../events.js';
import { ratio } from './util.js';

export function attackSummary(events) {
  const attacks = activeEvents(events).filter((ev) => ev.type === 'attack');
  const byOutcome = Object.fromEntries(Object.keys(EVENT_TYPES.attack.outcomes).map((k) => [k, 0]));
  for (const ev of attacks) byOutcome[ev.outcome] += 1;
  const scores = attacks.filter(isScore).length;
  const shots = attacks.filter(isShot).length;
  return {
    attacks: attacks.length,
    scores,
    shots,
    // Attack conversion = scores / attacks
    conversion: ratio(scores, attacks.length),
    // Attacks that died without a shot
    noShot: attacks.length - shots,
    byOutcome,
  };
}
