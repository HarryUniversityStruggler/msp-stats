import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLineup, lineupEntry, lineupProblems, mergeSquad, parseSquadText, shortName, squadToCsv } from '../src/squad.js';

test('paste accepts number, name and position in any order, skips headers', () => {
  const players = parseSquadText('Number,Name,Position\n14, Sean Murphy, FF\nCian O\'Brien\t3\nTom Kelly\n\n');
  assert.deepEqual(players, [
    { name: 'Sean Murphy', number: 14, position: 'FF' },
    { name: "Cian O'Brien", number: 3, position: '' },
    { name: 'Tom Kelly', number: null, position: '' },
  ]);
});

test('merging updates players with the same name instead of duplicating', () => {
  let n = 0;
  const id = () => `p${++n}`;
  let squad = mergeSquad([], parseSquadText('Sean Murphy, 14\nTom Kelly'), id);
  squad = mergeSquad(squad, parseSquadText('sean murphy, 11'), id);
  assert.equal(squad.length, 2);
  assert.equal(squad.find((p) => p.name === 'Sean Murphy').number, 11);
  assert.ok(squadToCsv(squad).startsWith('number,name,position\n11,Sean Murphy,'));
});

test('match-day lineup: starters first, numbers can change per game', () => {
  const squad = [
    { id: 'a', name: 'Sean Murphy', number: 14, position: 'FF' },
    { id: 'b', name: 'Tom Kelly', number: 9, position: '' },
    { id: 'c', name: 'Joe Bloggs', number: 20, position: '' },
  ];
  const lu = buildLineup(squad, { a: { role: 'start', number: 13 }, b: { role: 'sub', number: 9 }, c: { role: 'out' } });
  assert.deepEqual(lu.map((p) => [p.name, p.number, p.role]), [['Sean Murphy', 13, 'start'], ['Tom Kelly', 9, 'sub']]);
  assert.equal(lineupEntry(lu, 13).playerId, 'a');
  assert.deepEqual(lineupProblems(lu), []);
});

test('duplicate or missing numbers are flagged', () => {
  const lu = [
    { playerId: 'a', name: 'A', number: 5, role: 'start' },
    { playerId: 'b', name: 'B', number: 5, role: 'start' },
    { playerId: 'c', name: 'C', number: null, role: 'sub' },
  ];
  assert.equal(lineupProblems(lu).length, 2);
});

test('short name is the surname', () => {
  assert.equal(shortName('Sean Óg Murphy'), 'Murphy');
  assert.equal(shortName('Pelé'), 'Pelé');
});
