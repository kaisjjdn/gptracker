import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TRACKED } from '@/collectors/tracked';
import { matchesSearch, searchNames } from './search';

const find = (query: string) =>
  TRACKED.filter((g) => matchesSearch(searchNames(g), query.toLowerCase())).map((g) => g.slug);

test('short names and the other language find a game', () => {
  assert.deepEqual(find('gta 5'), ['grand-theft-auto-v']);
  assert.deepEqual(find('GTA V'), ['grand-theft-auto-v']);
  assert.deepEqual(find('그타5'), ['grand-theft-auto-v']);
  assert.ok(find('gta').length >= 4);
  assert.deepEqual(find('skyrim'), ['skyrim-anniversary-edition']);
  assert.deepEqual(find('스카이림'), ['skyrim-anniversary-edition']);
  assert.deepEqual(find('엘든 링'), ['elden-ring', 'elden-ring-nightreign']);
  assert.deepEqual(find('rdr2'), ['red-dead-redemption-2']);
  assert.deepEqual(find('파판16'), ['final-fantasy-xvi']);
  assert.deepEqual(find('witcher 3'), ['the-witcher-3']);
});

test('every game has a Korean and an English name to be found by', () => {
  for (const g of TRACKED) {
    const names = searchNames(g);
    assert.ok(names.some((n) => /[가-힣]/.test(n)), `${g.slug} has no Korean name`);
    assert.ok(names.some((n) => /[a-z]{3}/.test(n)), `${g.slug} has no English name`);
  }
});
