// Shots module: shot list for the map, and accuracy from play / frees.

import { activeEvents, attackNumbers, filterByHalf } from '../log.js';
import { isScore, isShot } from '../events.js';
import { ratio } from './util.js';

// filters: { half: 'all'|1|2.., source: 'all'|'play'|'free', player: 'all'|number }
export function shotList(log, filters = {}) {
  const nums = attackNumbers(log);
  let shots = filterByHalf(activeEvents(log), filters.half).filter(isShot);
  if (filters.source === 'play') shots = shots.filter((ev) => !ev.fromFree);
  if (filters.source === 'free') shots = shots.filter((ev) => ev.fromFree);
  if (filters.player != null && filters.player !== 'all') {
    shots = shots.filter((ev) => ev.player === Number(filters.player));
  }
  return shots.map((ev) => ({ ...ev, attackNo: nums.get(ev.id), scored: isScore(ev) }));
}

function accuracy(shots) {
  return ratio(shots.filter(isScore).length, shots.length);
}

export function shotSummary(log, half = 'all') {
  const shots = filterByHalf(activeEvents(log), half).filter(isShot);
  return {
    all: accuracy(shots),
    fromPlay: accuracy(shots.filter((ev) => !ev.fromFree)),
    fromFree: accuracy(shots.filter((ev) => ev.fromFree)),
  };
}
