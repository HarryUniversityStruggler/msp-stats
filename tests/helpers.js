import { createEvent } from '../src/events.js';

// Build a small log quickly in tests: mk('attack', 'point', { player: 14 })
export function makeLog() {
  let seq = 0;
  const log = [];
  const mk = (type, outcome, fields = {}, ctx = {}) => {
    seq += 1;
    const ev = createEvent({ type, outcome, ...fields }, {
      id: `e${seq}`, matchId: 'm1', seq, half: ctx.half ?? 1, timeMs: ctx.timeMs ?? seq * 60000, now: 0,
    });
    log.push(ev);
    return ev;
  };
  return { log, mk };
}
