import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, scorers } from '../src/report/report-data.js';
import { makeLog } from './helpers.js';

const lineup = [
  { playerId: 'a', name: 'Sean Murphy', number: 14, role: 'start' },
  { playerId: 'b', name: 'Tom Kelly', number: 11, role: 'start' },
  { playerId: 'c', name: 'Joe Bloggs', number: 22, role: 'sub' },
];
const meta = { opposition: 'Mungret', competition: 'League', date: '2026-12-03', tracked: { kickouts_ours: true, kickouts_theirs: true }, lineup };

test('scorers list goals-points with frees, highest first', () => {
  const { log, mk } = makeLog();
  mk('attack', 'point', { player: 11 });
  mk('attack', 'goal', { player: 14 });
  mk('attack', 'point', { player: 14, fromFree: true });
  mk('attack', 'two_point', { player: 14 });
  mk('attack', 'wide', { player: 11 });
  const s = scorers(log, lineup);
  assert.deepEqual(s.map((r) => [r.name, r.text]), [['Murphy (14)', '1-03 (0-01f)'], ['Kelly (11)', '0-01']]);
});

test('half-time report covers the 1st half only; full time adds totals', () => {
  const { log, mk } = makeLog();
  mk('attack', 'point', { player: 14 }, { half: 1 });
  mk('attack', 'goal', { player: 11 }, { half: 2, timeMs: 60000 });
  mk('sub', 'standard', { player: 22, offPlayer: 11, offPlayerId: 'b' }, { half: 2, timeMs: 120000 });
  const ht = buildReport(meta, log, 'half');
  assert.equal(ht.stage, 'Half time');
  assert.equal(ht.score.us, '0-01 (1)');
  assert.equal(ht.cols.length, 1);
  assert.equal(ht.shots.length, 1);
  const ft = buildReport(meta, log, 'full');
  assert.equal(ft.score.us, '1-01 (4)');
  assert.deepEqual(ft.cols.map((c) => c.label), ['1st half', '2nd half', 'Total']);
  assert.equal(ft.title, 'MSP v Mungret');
  assert.deepEqual(ft.subs, ["2nd 2'  Bloggs on for Kelly"]);
});

import { kickoutBattle, keptByDepth, momentum, shootingProfile } from '../src/report/report-data.js';
import { CONFIG } from '../src/config.js';

test('kickout battle: kept, opposition won, total won and share', () => {
  const { log, mk } = makeLog();
  mk('kickout', 'won_clean', { team: 'ours', x: 40, y: 30 });
  mk('kickout', 'lost_break', { team: 'ours', x: 40, y: 60 });
  mk('kickout', 'lost_out', { team: 'ours', x: 0, y: 80 });
  mk('kickout', 'lost_clean', { team: 'theirs', x: 40, y: 100 }); // we won theirs
  const b = kickoutBattle(log);
  assert.equal(b.total, 4);
  assert.deepEqual([b.us.kept.n, b.us.kept.d, b.us.oppWon.n, b.us.totalWon.n], [1, 3, 1, 2]);
  assert.deepEqual([b.them.kept.n, b.them.oppWon.n, b.them.totalWon.n], [0, 2, 2]);
  assert.equal(b.us.out, 1);
  const d = keptByDepth(log, 'ours');
  assert.deepEqual(d.short, { n: 1, d: 1 });
  assert.deepEqual(d.mid, { n: 0, d: 1 });
  assert.deepEqual(d.long, { n: 0, d: 1 });
});

test('shooting profile: points per shot, arc and distance bands', () => {
  const { log, mk } = makeLog();
  const L = CONFIG.PITCH.lengthM;
  const W = CONFIG.PITCH.widthM;
  mk('attack', 'goal', { x: W / 2, y: L - 10 }); // 10 m
  mk('attack', 'point', { x: W / 2, y: L - 30 }); // 30 m
  mk('attack', 'two_point', { x: W / 2, y: L - 45 }); // 45 m
  mk('attack', 'wide', { x: W / 2, y: L - 42 });
  mk('attack', 'turnover');
  const s = shootingProfile(log);
  assert.equal(s.shots, 4);
  assert.equal(s.points, 6);
  assert.equal(s.ptsPerShot, 1.5);
  assert.deepEqual(s.twoPointers, { n: 1, d: 2 });
  assert.equal(s.outside.d, 2);
  assert.deepEqual(s.bands.map((b) => [b.n, b.d, b.points]), [[1, 1, 3], [1, 1, 1], [1, 2, 2]]);
});

test('momentum: running points on one clock, big scores listed', () => {
  const { log, mk } = makeLog();
  mk('attack', 'point', {}, { half: 1, timeMs: 5 * 60000 });
  mk('opp_score', 'goal', {}, { half: 1, timeMs: 10 * 60000 });
  mk('attack', 'two_point', { player: 14 }, { half: 2, timeMs: 2 * 60000 });
  const m = momentum(log);
  assert.deepEqual(m.us.map((p) => [p.t / 60000, p.pts]), [[0, 0], [5, 1], [37, 3]]);
  assert.deepEqual(m.them.at(-1), { t: 10 * 60000, pts: 3 });
  assert.deepEqual(m.big.map((b) => [b.team, b.kind, b.running]), [['them', 'goal', '1-3'], ['us', 'two_point', '3-3']]);
  assert.equal(m.halfMarks[0].t, 35 * 60000);
});

import { teamInks, reportFileName } from '../src/report/pdf.js';

test('report colours: clashing team colours fall back so lines stay apart', () => {
  // Both red: opposition uses their second colour
  assert.deepEqual(teamInks({ us: ['#d71920', '#ffffff'], them: ['#cc0000', '#1f4fa8'] }), { us: '#d71920', them: '#1f4fa8' });
  // White first colour is skipped for lines
  assert.equal(teamInks({ us: ['#ffffff', '#d71920'], them: ['#1f4fa8'] }).us, '#d71920');
  assert.equal(reportFileName({ opposition: 'St. Pat\'s' }, 'half'), "MSP-v-St-Pat-s_HT_report.pdf");
});
