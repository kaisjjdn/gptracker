import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isHot, plan, type GameState } from './schedule';

const HOUR = 3_600_000;
const now = new Date('2026-11-16T03:37:00Z');
const ago = (hours: number) => new Date(now.getTime() - hours * HOUR);
const state = (over: Partial<GameState>): GameState => ({
  checkedAt: ago(12), changedAt: ago(24 * 60), onSale: false, releaseDate: '2020-01-01', ...over,
});

test('games on sale, recently changed, new or unreleased are hot', () => {
  assert.equal(isHot(state({}), now), false);
  assert.equal(isHot(state({ onSale: true }), now), true);
  assert.equal(isHot(state({ changedAt: ago(24 * 3) }), now), true);
  assert.equal(isHot(state({ releaseDate: '2026-10-23' }), now), true);
  assert.equal(isHot(state({ releaseDate: '2026-11-19' }), now), true); // not out yet
  assert.equal(isHot(state({ releaseDate: null }), now), false);
});

test('hot games are read every run, the rest every third day', () => {
  const items = [
    { item: 'hot-12h', state: state({ onSale: true }) },
    { item: 'hot-2h', state: state({ onSale: true, checkedAt: ago(2) }) },
    { item: 'cold-12h', state: state({}) },
    { item: 'cold-3d', state: state({ checkedAt: ago(72) }) },
  ];
  const p = plan(items, now);
  assert.deepEqual([...p.due].sort(), ['cold-3d', 'hot-12h']);
  assert.equal(p.hot, 1);
  assert.equal(p.resting, 2);
});

test('never-read games come first, then the longest past due', () => {
  const items = [
    { item: 'cold-4d', state: state({ checkedAt: ago(96) }) }, // 26 hours past due
    { item: 'hot-30h', state: state({ onSale: true, checkedAt: ago(30) }) }, // 20 hours past due
    { item: 'new', state: undefined },
    { item: 'hot-12h', state: state({ onSale: true }) }, // 2 hours past due
  ];
  assert.deepEqual(plan(items, now).due, ['new', 'cold-4d', 'hot-30h', 'hot-12h']);
});

test('quiet games are not pushed back forever by games on sale', () => {
  // A hot game that missed one run is 2.4 of its intervals late, a quiet game
  // left for five days only 1.7 of its own; the quiet one has waited far longer.
  const items = [
    { item: 'hot-24h', state: state({ onSale: true, checkedAt: ago(24) }) },
    { item: 'cold-5d', state: state({ checkedAt: ago(120) }) },
  ];
  assert.deepEqual(plan(items, now).due, ['cold-5d', 'hot-24h']);
});
