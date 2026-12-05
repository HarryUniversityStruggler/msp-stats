import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addToList, removeFromList, searchList, isListed } from '../src/picklist.js';

test('picklist: add, dedupe, search, remove', () => {
  let l = addToList([], ' Fr. Casey\'s ');
  l = addToList(l, 'Kilmallock');
  l = addToList(l, 'kilmallock');
  l = addToList(l, 'Na Piarsaigh');
  assert.deepEqual(l, ["Fr. Casey's", 'Kilmallock', 'Na Piarsaigh']);
  assert.deepEqual(searchList(l, 'pia'), ['Na Piarsaigh']);
  assert.deepEqual(searchList(l, 'k'), ['Kilmallock']);
  assert.deepEqual(searchList(l, 'a'), ["Fr. Casey's", 'Kilmallock', 'Na Piarsaigh']);
  assert.ok(isListed(l, 'KILMALLOCK'));
  assert.deepEqual(removeFromList(l, 'kilmallock'), ["Fr. Casey's", 'Na Piarsaigh']);
});
