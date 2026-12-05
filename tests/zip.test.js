import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crc32, zipFiles } from '../src/zip.js';

test('zip: known CRC and a valid archive layout', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const z = zipFiles([{ name: 'a.csv', text: 'x,y\n1,2\n' }, { name: 'b.json', text: '{}' }]);
  const v = new DataView(z.buffer);
  assert.equal(v.getUint32(0, true), 0x04034b50);
  assert.equal(v.getUint32(z.length - 22, true), 0x06054b50);
  assert.equal(v.getUint16(z.length - 22 + 10, true), 2);
});
