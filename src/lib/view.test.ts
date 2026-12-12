import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildChanges, cheapestStore, comparable, firstSaleAfterRelease, giftPrice, highlights, inScope, isReleased, lowestOverTime, parseWatchKey, releaseCalendar, saleOutlook, saleList, salePeriods, sortGames, verdict, watchItems, type GameView, type EventRow, type PointRow, type Series } from './view';

const DAY = 86_400_000;
const ev = (t: number, type: string, note = '', saleName: string | null = null): EventRow => ({ t, type, note, saleName, saleEndsAt: null });

test('labels each price step from the events recorded with it', () => {
  const points: PointRow[] = [
    { t: 1, base: 69800, sale: null, member: null },
    { t: 2, base: 69800, sale: 48860, member: null },
    { t: 3, base: 79800, sale: null, member: null },
  ];
  const events = [
    ev(1, 'new_listing', '정가 ₩69,800로 추적을 시작했어요.'),
    ev(2, 'sale_start', '30% 할인', '여름 세일'),
    ev(3, 'base_price_up', '정가가 올랐어요.'),
    ev(3, 'sale_end', '세일이 끝났어요.'),
  ];
  const changes = buildChanges(points, events);
  assert.deepEqual(changes.map((c) => [c.kind, c.label, c.price]), [
    ['launch', '추적 시작', 69800],
    ['sale', '여름 세일', 48860],
    ['end', '세일 종료', 79800],
  ]);
  assert.equal(changes[2].note, '세일이 끝났어요. 정가가 올랐어요.');
  assert.deepEqual(salePeriods(points), [{ s: 2, e: 3 }]);
});

test('a sale without a name gets a generic label, and an open sale has no end', () => {
  const points: PointRow[] = [
    { t: 1, base: 100, sale: null, member: null },
    { t: 2, base: 100, sale: 50, member: null },
  ];
  assert.equal(buildChanges(points, [ev(2, 'sale_start')])[1].label, '세일 시작');
  assert.deepEqual(salePeriods(points), [{ s: 2, e: null }]);
});

test('lowest price across shops over time', () => {
  const a = [{ t: 1, price: 50000, note: 'a1' }, { t: 5, price: 42000, note: 'a2' }];
  const b = [{ t: 3, price: 45000, note: 'b1' }, { t: 7, price: 47000, note: 'b2' }];
  assert.deepEqual(lowestOverTime([a, b]), [
    { t: 1, price: 50000, note: 'a1' },
    { t: 3, price: 45000, note: 'b1' },
    { t: 5, price: 42000, note: 'a2' },
  ]);
});

const series = (changes: Series['changes'], over: Partial<Series> = {}): Series => {
  const last = changes.at(-1)!;
  return {
    key: 'ps', storeName: 'PS 스토어', chip: 'PS5', edition: null, url: '', changes, sales: [], cur: last.price, base: last.base,
    member: null, korean: null, subscription: null, low: Math.min(...changes.map((c) => c.price)), pct: 0, saleEndsAt: null, editions: [], ...over,
  };
};
const step = (day: number, price: number, kind: Series['changes'][number]['kind']) => ({ t: day * DAY, price, base: 60000, kind, label: '', note: '' });

test('verdict: too little history, good time, and wait', () => {
  assert.equal(verdict(series([step(0, 60000, 'launch')]), DAY).head, '기록 쌓는 중');
  const low = series([step(0, 60000, 'launch'), step(100, 30000, 'sale')]);
  assert.equal(verdict(low, 101 * DAY).head, '사기 좋은 때');
  const back = series([step(0, 60000, 'launch'), step(100, 30000, 'sale'), step(114, 60000, 'end')]);
  const v = verdict(back, 150 * DAY);
  assert.equal(v.head, '기다려 보세요');
  assert.match(v.text, /100% 비싸요/);
  assert.match(v.sub, /50일 전/);
});

test('a bigger edition is left out of price comparisons unless nothing else is sold', () => {
  const plain = series([step(0, 60000, 'launch')]);
  const complete = series([step(0, 30000, 'launch')], { key: 'sw', edition: '컴플리트 에디션' });
  assert.deepEqual(comparable([plain, complete]), [plain]);
  assert.deepEqual(comparable([complete]), [complete]);
});

test('sorts games by release date, price and discount', () => {
  const game = (slug: string, releaseDate: string | null, price: number, pct: number): GameView => ({
    slug, title: slug, genre: null, publisher: null, coverUrl: null, releaseDate, disc: null,
    series: [series([step(0, price, 'launch')], { pct })],
  });
  const games = [game('old', '2020-03-20', 30000, 50), game('undated', null, 10000, 0), game('new', '2026-11-19', 89800, 0)];
  const order = (key: Parameters<typeof sortGames>[1], dir: Parameters<typeof sortGames>[2]) => sortGames(games, key, dir).map((g) => g.slug);
  assert.deepEqual(order('release', 'desc'), ['new', 'old', 'undated']);
  assert.deepEqual(order('release', 'asc'), ['old', 'new', 'undated']);
  assert.deepEqual(order('price', 'asc'), ['undated', 'old', 'new']);
  assert.deepEqual(order('discount', 'desc'), ['old', 'undated', 'new']);
  assert.deepEqual(order('name', 'asc'), ['new', 'old', 'undated']);
  assert.deepEqual(order('name', 'desc'), ['undated', 'old', 'new']);
});

test('scope narrows a game to one platform and to Korean-language versions', () => {
  const ps = series([step(0, 60000, 'launch')], { key: 'ps', korean: false });
  const xb = series([step(0, 50000, 'launch')], { key: 'xb', korean: true });
  const game: GameView = { slug: 'g', title: 'g', genre: null, publisher: null, coverUrl: null, releaseDate: null, disc: null, series: [ps, xb] };
  assert.deepEqual(inScope(game, { platform: null, korean: false }), [ps, xb]);
  assert.deepEqual(inScope(game, { platform: 'ps', korean: false }), [ps]);
  assert.deepEqual(inScope(game, { platform: null, korean: true }), [xb]);
  assert.deepEqual(inScope(game, { platform: 'ps', korean: true }), []);
  assert.deepEqual(inScope(game, { platform: 'sw', korean: false }), []);
});

test('highlights: sales ending soon, sales just started, and fresh lows', () => {
  const now = 100 * DAY;
  const game = (slug: string, s: Series): GameView => ({ slug, title: slug, genre: null, publisher: null, coverUrl: null, releaseDate: null, disc: null, series: [s] });
  const ending = game('ending', series([step(0, 60000, 'launch'), step(80, 30000, 'sale')], { pct: 50, saleEndsAt: now + 2 * DAY }));
  const later = game('later', series([step(0, 60000, 'launch'), step(80, 30000, 'sale')], { pct: 50, saleEndsAt: now + 10 * DAY }));
  const fresh = game('fresh', series([step(0, 60000, 'launch'), step(99, 45000, 'sale')], { pct: 25, saleEndsAt: now + 20 * DAY }));
  const firstSeenOnSale = game('first-seen', series([step(99, 30000, 'launch')], { pct: 50 }));
  const h = highlights([later, ending, fresh, firstSeenOnSale], now);
  assert.deepEqual(h.ending.map((x) => x.game.slug), ['ending']);
  assert.deepEqual(h.started.map((x) => x.game.slug), ['fresh']);
  assert.deepEqual(h.lows.map((x) => x.game.slug), ['fresh']); // "ending" reached its low 20 days ago
});

test('cheapest store: needs two stores selling the plain game at different prices', () => {
  const at = (key: Series['key'], price: number, over: Partial<Series> = {}) => series([step(0, price, 'launch')], { key, storeName: key, ...over });
  const game = (list: Series[]): GameView => ({ slug: 'g', title: 'g', genre: null, publisher: null, coverUrl: null, releaseDate: null, disc: null, series: list });
  const c = cheapestStore(game([at('ps', 60000), at('xb', 45000), at('sw', 50000)]))!;
  assert.deepEqual([c.best.key, c.next.key], ['xb', 'sw']);
  assert.equal(cheapestStore(game([at('ps', 60000)])), null);
  assert.equal(cheapestStore(game([at('ps', 60000), at('xb', 60000)])), null);
  assert.equal(cheapestStore(game([at('ps', 60000), at('sw', 30000, { edition: '컴플리트 에디션' })])), null);
});

const gameOf = (slug: string, s: Series[], over: Partial<GameView> = {}): GameView => ({
  slug, title: slug, genre: null, publisher: null, coverUrl: null, releaseDate: null, series: s, disc: null, ...over,
});

test('watchlist: saved keys find the game, store and edition they were saved for', () => {
  assert.deepEqual(parseWatchKey('elden-ring:xb:디럭스 에디션: 확장'), { slug: 'elden-ring', family: 'xb', edition: '디럭스 에디션: 확장' });
  assert.equal(parseWatchKey('elden-ring:pc'), null);
  const deluxe = { ...series([step(0, 90000, 'launch')]), name: '디럭스 에디션' };
  const games = [gameOf('a', [series([step(0, 60000, 'launch'), step(5, 30000, 'sale')], { pct: 50, editions: [deluxe] })])];
  const items = watchItems(games, ['a:ps', 'a:ps:디럭스 에디션', 'a:xb', 'gone:ps', 'a:ps:없는 에디션']);
  assert.deepEqual(items.map((i) => [i.key, i.label, i.cur, i.pct]), [
    ['a:ps', '기본판', 30000, 50],
    ['a:ps:디럭스 에디션', '디럭스 에디션', 90000, 0],
  ]);
});

test('sale outlook: how often and how deep, and when the next sale may come', () => {
  assert.equal(saleOutlook(series([step(0, 60000, 'launch')])), null);
  const s = series(
    [step(0, 60000, 'launch'), step(10, 30000, 'sale'), step(20, 60000, 'end'), step(70, 42000, 'sale'), step(80, 60000, 'end'), step(130, 30000, 'sale'), step(140, 60000, 'end')],
    { sales: [{ s: 10 * DAY, e: 20 * DAY }, { s: 70 * DAY, e: 80 * DAY }, { s: 130 * DAY, e: 140 * DAY }] },
  );
  const o = saleOutlook(s)!;
  assert.deepEqual([o.count, o.typicalPct, o.deepestPct, o.gapDays, o.nextAt, o.onSale, o.rough], [3, 50, 50, 60, 190 * DAY, false, true]);
  const one = saleOutlook(series([step(0, 60000, 'launch'), step(10, 45000, 'sale')], { sales: [{ s: 10 * DAY, e: null }] }))!;
  assert.deepEqual([one.gapDays, one.nextAt, one.onSale, one.typicalPct], [null, null, true, 25]);
});

test('release calendar: upcoming by month, recent releases and the wait for a first sale', () => {
  const now = new Date('2026-12-03T12:00:00+09:00').getTime();
  const at = (d: string) => new Date(`${d}T00:00:00+09:00`).getTime();
  const tracked = (release: string, saleDay: string | null) =>
    series([
      { t: at(release) - DAY, price: 60000, base: 60000, kind: 'launch', label: '', note: '' },
      ...(saleDay ? [{ t: at(saleDay), price: 45000, base: 60000, kind: 'sale' as const, label: '', note: '' }] : []),
    ]);
  const games = [
    gameOf('jan', [tracked('2027-01-20', null)], { releaseDate: '2027-01-20' }),
    gameOf('dec', [tracked('2026-12-10', null)], { releaseDate: '2026-12-10' }),
    gameOf('dec2', [tracked('2026-12-04', null)], { releaseDate: '2026-12-04' }),
    gameOf('r1', [tracked('2026-10-01', '2026-10-31')], { releaseDate: '2026-10-01' }),
    gameOf('r2', [tracked('2026-11-01', '2026-11-11')], { releaseDate: '2026-11-01' }),
    gameOf('r3', [tracked('2026-11-20', null)], { releaseDate: '2026-11-20' }),
    gameOf('old', [tracked('2026-01-01', '2026-03-02')], { releaseDate: '2026-01-01' }),
    // Tracked only long after release: its first sale may have been missed.
    gameOf('late', [series([step(20000, 60000, 'launch'), step(20010, 30000, 'sale')])], { releaseDate: '2020-01-01' }),
  ];
  const cal = releaseCalendar(games, now);
  assert.deepEqual(cal.upcoming.map((m) => [m.month, m.games.map((g) => g.slug)]), [['2026-12', ['dec2', 'dec']], ['2027-01', ['jan']]]);
  assert.deepEqual(cal.recent.map((r) => [r.game.slug, r.firstSale?.days ?? null]), [['r3', null], ['r2', 10], ['r1', 30]]);
  assert.equal(firstSaleAfterRelease(games[7]), null);
  assert.deepEqual([cal.usualDaysToSale, cal.samples], [30, 3]);
});

test('a game counts as released from its release day in Korea', () => {
  const g = (releaseDate: string | null) => gameOf('g', [], { releaseDate });
  const lateDec2 = new Date('2026-12-02T23:30:00+09:00').getTime(); // 14:30 UTC, still Dec 2 in Korea
  assert.equal(isReleased(g('2026-12-03'), lateDec2), false);
  assert.equal(isReleased(g('2026-12-03'), lateDec2 + 3_600_000), true);
  assert.equal(isReleased(g(null), lateDec2), true);
});

test('sale list: released games on sale, biggest discount first, per store or cheapest store', () => {
  const now = 100 * DAY;
  const g = (slug: string, list: Series[], releaseDate: string | null = null): GameView => ({
    slug, title: slug, genre: null, publisher: null, coverUrl: null, releaseDate, disc: null, series: list,
  });
  const ps = series([step(0, 60000, 'launch'), step(99, 30000, 'sale')], { pct: 50 });
  const sw = series([step(0, 60000, 'launch'), step(99, 42000, 'sale')], { key: 'sw', pct: 30 });
  const ended = series([step(0, 60000, 'launch'), step(99, 30000, 'sale')], { pct: 50, saleEndsAt: now - 1 });
  const full = series([step(0, 60000, 'launch')]);
  const games = [g('a', [sw, ps]), g('b', [sw]), g('c', [ended]), g('d', [full]), g('e', [ps], '2027-01-01')];
  assert.deepEqual(saleList(games, null, now).map((i) => [i.game.slug, i.series.key]), [['a', 'ps'], ['b', 'sw']]);
  assert.deepEqual(saleList(games, 'sw', now).map((i) => i.game.slug), ['a', 'b']);
  assert.deepEqual(saleList(games, 'xb', now), []);
});

test('gift card price: a discount off face value, rounded to 10 won', () => {
  assert.equal(giftPrice(69800, 8), 64220);
  assert.equal(giftPrice(69800, 0), null);
  assert.equal(giftPrice(69800, undefined), null);
  assert.equal(giftPrice(69800, 100), null);
});
