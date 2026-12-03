import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { attackSummary, formatScore, kickoutSummary, matchSummary, oppScore, ourScore, shotList, shotSummary } from '../src/stats/index.js';
import { deleteEvent } from '../src/log.js';
import { makeLog } from './helpers.js';

test('our score: goals, points and 2-pointers (count as 2 points)', () => {
  const { log, mk } = makeLog();
  mk('attack', 'goal');
  mk('attack', 'point');
  mk('attack', 'two_point');
  mk('attack', 'wide');
  const s = ourScore(log);
  assert.deepEqual(s, { goals: 1, points: 3, total: 6 });
  assert.equal(formatScore(s), '1-03 (6)');
});

test('deleted events never count', () => {
  const { log, mk } = makeLog();
  mk('attack', 'goal');
  assert.equal(ourScore(deleteEvent(log, 'e1', 1)).total, 0);
});

test('score values come from config', () => {
  const { log, mk } = makeLog();
  mk('attack', 'goal');
  const cfg = { ...CONFIG, SCORE_VALUES: { point: 1, two_point: 2, goal: 5 } };
  assert.equal(ourScore(log, cfg).total, 5);
});

test('opposition +/- buttons, never below zero', () => {
  const { log, mk } = makeLog();
  mk('opp_score', 'point');
  mk('opp_score', 'point');
  mk('opp_score', 'two_point');
  mk('opp_score', 'point', { delta: -1 });
  mk('opp_score', 'goal', { delta: -1 });
  assert.deepEqual(oppScore(log), { goals: 0, points: 3, total: 3 });
});

test('attack conversion = scores / attacks, plus attacks with no shot', () => {
  const { log, mk } = makeLog();
  mk('attack', 'point');
  mk('attack', 'wide');
  mk('attack', 'turnover');
  mk('attack', 'goal');
  const a = attackSummary(log);
  assert.equal(a.attacks, 4);
  assert.equal(a.scores, 2);
  assert.deepEqual(a.conversion, { n: 2, d: 4, pct: 50 });
  assert.equal(a.noShot, 1);
  assert.equal(a.byOutcome.turnover, 1);
});

test('no attacks gives null %, not 0%', () => {
  assert.equal(attackSummary([]).conversion.pct, null);
});

test('shot accuracy split from play and from frees', () => {
  const { log, mk } = makeLog();
  mk('attack', 'point', { fromFree: true });
  mk('attack', 'wide', { fromFree: true });
  mk('attack', 'point');
  mk('attack', 'blocked');
  mk('attack', 'short');
  mk('attack', 'turnover'); // not a shot
  const s = shotSummary(log);
  assert.deepEqual(s.all, { n: 2, d: 5, pct: 40 });
  assert.deepEqual(s.fromFree, { n: 1, d: 2, pct: 50 });
  assert.deepEqual(s.fromPlay, { n: 1, d: 3, pct: 33 });
});

test('shot map filters by half, source and player, with attack numbers', () => {
  const { log, mk } = makeLog();
  mk('attack', 'point', { player: 14, x: 40, y: 120 }, { half: 1 });
  mk('attack', 'turnover', {}, { half: 1 });
  mk('attack', 'wide', { player: 11, fromFree: true, x: 30, y: 100 }, { half: 2, timeMs: 1000 });
  assert.equal(shotList(log).length, 2);
  assert.equal(shotList(log, { half: 2 })[0].attackNo, 3);
  assert.equal(shotList(log, { source: 'play' }).length, 1);
  assert.equal(shotList(log, { player: '11' }).length, 1);
  assert.equal(shotList(log)[0].scored, true);
});

test('kickouts: kept %, we-won %, and won/total per zone', () => {
  const { log, mk } = makeLog();
  const L = CONFIG.PITCH.lengthM;
  // Our kickouts, measured from our goal (y = 0)
  mk('kickout', 'won_clean', { team: 'ours', x: 10, y: 30 }); // short-left
  mk('kickout', 'lost_break', { team: 'ours', x: 80, y: 90 }); // long-right
  mk('kickout', 'won_break', { team: 'ours', x: 42, y: 60 }); // mid-centre
  // Their kickout from their goal (y = L): x = 10 is THEIR right
  mk('kickout', 'lost_clean', { team: 'theirs', x: 10, y: L - 30 });

  const ours = kickoutSummary(log, 'ours');
  assert.deepEqual(ours.kept, { n: 2, d: 3, pct: 67 });
  assert.equal(ours.clean, 1);
  assert.equal(ours.zones['short-left'].total, 1);
  assert.equal(ours.zones['long-right'].weWon, 0);
  assert.equal(ours.zones['mid-centre'].kept, 1);

  const theirs = kickoutSummary(log, 'theirs');
  assert.deepEqual(theirs.weWon, { n: 1, d: 1, pct: 100 });
  assert.equal(theirs.zones['short-right'].total, 1);
});

test('untracked kickouts come back as null, not zero', () => {
  const s = matchSummary([], { kickouts_ours: false, kickouts_theirs: true });
  assert.equal(s.kickoutsOurs, null);
  assert.equal(s.kickoutsTheirs.total, 0);
});

test('out-of-play kickouts are lost for the kicker and counted separately', () => {
  const { log, mk } = makeLog();
  mk('kickout', 'lost_out', { team: 'ours', x: 0, y: 50 });
  mk('kickout', 'lost_out', { team: 'theirs', x: 85, y: 90 });
  mk('kickout', 'won_break', { team: 'ours', x: 40, y: 50 });
  const ours = kickoutSummary(log, 'ours');
  assert.deepEqual(ours.kept, { n: 1, d: 2, pct: 50 });
  assert.equal(ours.out, 1);
  assert.equal(ours.break, 1);
  assert.equal(ours.clean, 0);
  assert.deepEqual(kickoutSummary(log, 'theirs').weWon, { n: 1, d: 1, pct: 100 });
});
