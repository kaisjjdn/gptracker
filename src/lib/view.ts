// Shapes the screens work with, and the pure logic that builds them from
// stored price points and events. No database access here, so it is testable.

export type Family = 'ps' | 'sw' | 'xb';
export type ChangeKind = 'launch' | 'sale' | 'end' | 'hike' | 'cut' | 'other';

// One step in a price history: from `t` on, the price was `price`.
export type Change = { t: number; price: number; base: number; kind: ChangeKind; label: string; note: string };

// The price history of one item on one store.
export type Track = {
  url: string | null;
  changes: Change[];
  sales: { s: number; e: number | null }[]; // periods spent on sale; e is null while it runs
  cur: number;
  base: number;
  member: number | null;
  low: number;
  pct: number; // current discount off the regular price
  saleEndsAt: number | null;
  korean: boolean | null; // Korean text supported; null when the store does not say
  subscription: string | null; // subscription that includes it at no extra cost
};

// A store's view of a game: the plain game's history, plus that of every other
// edition the store sells.
export type Series = Track & {
  key: Family;
  storeName: string;
  chip: string; // console label for the list
  edition: string | null; // set when this store only sells a bigger edition, not the plain game
  editions: (Track & { name: string })[]; // cheapest first
};

export type DiscView = {
  changes: { t: number; price: number; note: string }[]; // lowest price across shops over time
  cur: number;
  low: number;
  sellers: { name: string; note: string | null; price: number; url: string | null }[];
  affiliate: boolean;
};

export type GameView = {
  slug: string;
  title: string;
  genre: string | null;
  publisher: string | null;
  coverUrl: string | null;
  releaseDate: string | null; // YYYY-MM-DD
  series: Series[];
  disc: DiscView | null;
};

export type PointRow = { t: number; base: number; sale: number | null; member: number | null };
export type EventRow = { t: number; type: string; note: string | null; saleName: string | null; saleEndsAt: number | null };

const PRIORITY = ['sale_start', 'sale_end', 'base_price_up', 'base_price_down', 'price_change', 'new_listing'];

// Turn stored price points, plus the events recorded at the same moments, into
// labelled steps for the chart and the change log.
export function buildChanges(points: PointRow[], events: EventRow[]): Change[] {
  return points.map((p, i) => {
    const at = events.filter((e) => e.t === p.t).sort((a, b) => PRIORITY.indexOf(a.type) - PRIORITY.indexOf(b.type));
    const main = at[0];
    const note = at.map((e) => e.note).filter(Boolean).join(' ');
    let kind: ChangeKind = 'other';
    let label = '가격 변경';
    if (i === 0) {
      kind = 'launch';
      label = note.includes('출시') ? '출시' : '추적 시작';
    } else if (main?.type === 'sale_start') {
      kind = 'sale';
      label = main.saleName ?? '세일 시작';
    } else if (main?.type === 'sale_end') {
      kind = 'end';
      label = '세일 종료';
    } else if (main?.type === 'base_price_up') {
      kind = 'hike';
      label = '정가 인상';
    } else if (main?.type === 'base_price_down') {
      kind = 'cut';
      label = '정가 인하';
    }
    return { t: p.t, price: p.sale ?? p.base, base: p.base, kind, label, note };
  });
}

export function salePeriods(points: PointRow[]): { s: number; e: number | null }[] {
  const periods: { s: number; e: number | null }[] = [];
  let open: { s: number; e: number | null } | null = null;
  for (const p of points) {
    if (p.sale !== null && !open) periods.push((open = { s: p.t, e: null }));
    else if (p.sale === null && open) {
      open.e = p.t;
      open = null;
    }
  }
  return periods;
}

// The lowest price across several shops over time. Each shop's history is a
// list of steps; a shop counts from its first step on.
export function lowestOverTime(histories: { t: number; price: number; note: string }[][]): DiscView['changes'] {
  const times = [...new Set(histories.flatMap((h) => h.map((x) => x.t)))].sort((a, b) => a - b);
  const out: DiscView['changes'] = [];
  for (const t of times) {
    let best: number | null = null;
    let note = '';
    for (const h of histories) {
      const step = h.findLast((x) => x.t <= t);
      if (!step) continue;
      if (best === null || step.price < best) {
        best = step.price;
        note = step.t === t ? step.note : '';
      }
    }
    if (best !== null && out.at(-1)?.price !== best) out.push({ t, price: best, note });
  }
  return out;
}

export const atLow = (s: Track) => s.changes.length > 1 && s.cur <= s.low;

// The stores to compare when showing one price for a game: those selling the
// plain game. A bigger edition is a different product, so it only counts when
// no store sells the plain game.
export function comparable(series: Series[]): Series[] {
  const plain = series.filter((s) => s.edition === null);
  return plain.length > 0 ? plain : series;
}

export type SortKey = 'release' | 'price' | 'discount' | 'name';
export type SortDir = 'asc' | 'desc';
// The direction each sort starts in: newest first, cheapest first, biggest discount first.
export const SORT_DEFAULT: Record<SortKey, SortDir> = { release: 'desc', price: 'asc', discount: 'desc', name: 'asc' };

// Which of a game's stores count for a visitor's choices: one platform only,
// Korean-language versions only, or both. Within those, the plain game is
// compared before bigger editions (see `comparable`). Empty when nothing fits.
export type Scope = { platform: Family | null; korean: boolean };
export function inScope(game: GameView, scope: Scope): Series[] {
  let list = scope.platform ? game.series.filter((s) => s.key === scope.platform) : game.series;
  if (scope.korean) list = list.filter((s) => s.korean === true);
  return list.length > 0 ? comparable(list) : [];
}
const everything: Scope = { platform: null, korean: false };

// Order games for the grid. Price and discount follow the stores in scope;
// games without a release date always go last.
export function sortGames(games: GameView[], key: SortKey, dir: SortDir, scope: Scope = everything): GameView[] {
  const sign = dir === 'asc' ? 1 : -1;
  const price = (g: GameView) => Math.min(...inScope(g, scope).map((s) => s.cur));
  const discount = (g: GameView) => Math.max(...inScope(g, scope).map((s) => s.pct));
  return [...games].sort((a, b) => {
    if (key === 'name') return sign * a.title.localeCompare(b.title, 'ko');
    if (key === 'release') {
      if (!a.releaseDate || !b.releaseDate) return Number(!a.releaseDate) - Number(!b.releaseDate);
      return sign * a.releaseDate.localeCompare(b.releaseDate);
    }
    const value = key === 'price' ? price : discount;
    return sign * (value(a) - value(b)) || price(a) - price(b);
  });
}

export type Highlight = { game: GameView; series: Series };
export type Highlights = { ending: Highlight[]; started: Highlight[]; lows: Highlight[] };

// What is worth a look today: sales about to end, sales that just began, and
// games that just reached their lowest recorded price.
export function highlights(games: GameView[], now: number, scope: Scope = everything, max = 12): Highlights {
  const DAYS = 86_400_000;
  const ending: Highlight[] = [];
  const started: Highlight[] = [];
  const lows: Highlight[] = [];
  for (const game of games) {
    const stores = [...inScope(game, scope)].sort((a, b) => a.cur - b.cur); // cheapest store speaks for the game
    const last = (s: Series) => s.changes.at(-1)!;
    const end = stores.find((s) => s.pct > 0 && s.saleEndsAt !== null && s.saleEndsAt > now && s.saleEndsAt - now <= 3 * DAYS);
    if (end) ending.push({ game, series: end });
    const start = stores.find((s) => s.pct > 0 && last(s).kind === 'sale' && now - last(s).t <= 3 * DAYS);
    if (start) started.push({ game, series: start });
    // A new low needs a history to be lower than, and has to be recent.
    const low = stores.find((s) => atLow(s) && s.cur < s.changes[0].price && now - last(s).t <= 7 * DAYS);
    if (low) lows.push({ game, series: low });
  }
  ending.sort((a, b) => a.series.saleEndsAt! - b.series.saleEndsAt!);
  started.sort((a, b) => b.series.changes.at(-1)!.t - a.series.changes.at(-1)!.t || b.series.pct - a.series.pct);
  lows.sort((a, b) => b.series.pct - a.series.pct);
  return { ending: ending.slice(0, max), started: started.slice(0, max), lows: lows.slice(0, max) };
}

// Where the plain game is cheapest right now, when two or more stores sell it
// at different prices: the cheapest store and the next one up.
export function cheapestStore(game: GameView): { best: Series; next: Series } | null {
  const plain = game.series.filter((s) => s.edition === null).sort((a, b) => a.cur - b.cur);
  if (plain.length < 2 || plain[0].cur === plain[1].cur) return null;
  return { best: plain[0], next: plain[1] };
}

export type Verdict = { tone: 'good' | 'wait' | 'ok'; head: string; text: string; sub: string };

const DAY = 86_400_000;
const won = (n: number) => '₩' + n.toLocaleString('ko-KR');
export const fmtDay = (t: number) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date(t)).replaceAll('-', '.');

// Is now a good time to buy? Based only on this listing's own history.
export function verdict(s: Track, now: number): Verdict {
  if (s.changes.length < 2) {
    return {
      tone: 'ok',
      head: '기록 쌓는 중',
      text: '추적을 시작한 지 얼마 안 됐어요.',
      sub: '가격 기록이 쌓이면 지금이 살 때인지 알려드려요.',
    };
  }
  const starts = s.changes.filter((c) => c.kind === 'sale');
  const n = starts.length;
  if (n === 0) return { tone: 'ok', head: '가격 변동 없음', text: '추적 이후 아직 세일한 적이 없어요.', sub: '' };
  const avg = n > 1 ? Math.round((starts[n - 1].t - starts[0].t) / (n - 1) / DAY) : null;
  const since = Math.round((now - starts[n - 1].t) / DAY);
  const hist = `지금까지 세일 ${n}번${avg ? `, 평균 ${avg}일 간격` : ''}이었어요.`;
  if (s.cur <= s.low) {
    return {
      tone: 'good',
      head: '사기 좋은 때',
      text: '지금이 역대 최저가예요.',
      sub: s.pct > 0 && s.saleEndsAt ? `이번 세일은 ${fmtDay(s.saleEndsAt)}에 끝나요. ${hist}` : hist,
    };
  }
  const diff = Math.round(((s.cur - s.low) / s.low) * 100);
  return {
    tone: diff >= 30 ? 'wait' : 'ok',
    head: diff >= 30 ? '기다려 보세요' : '나쁘지 않아요',
    text: `역대 최저가 ${won(s.low)}보다 ${diff}% 비싸요.`,
    sub: `${hist} 마지막 세일은 ${since}일 전에 시작했어요.`,
  };
}

// --- Watchlist -------------------------------------------------------------------

// A price alert as saved in the browser: "<slug>:<store>" for the game a store
// shows first, "<slug>:<store>:<edition name>" for one of its other editions.
export type WatchItem = {
  key: string;
  slug: string;
  title: string;
  coverUrl: string | null;
  family: Family;
  storeName: string;
  label: string; // which product: "기본판", or the edition
  cur: number;
  base: number;
  pct: number;
  low: number;
  saleEndsAt: number | null;
};

export function parseWatchKey(key: string): { slug: string; family: Family; edition: string | null } | null {
  const [slug, family, ...rest] = key.split(':');
  if (!slug || (family !== 'ps' && family !== 'sw' && family !== 'xb')) return null;
  return { slug, family, edition: rest.length > 0 ? rest.join(':') : null };
}

// The saved alerts that still match something on sale, in the order given.
export function watchItems(games: GameView[], keys: string[]): WatchItem[] {
  const bySlug = new Map(games.map((g) => [g.slug, g]));
  const items: WatchItem[] = [];
  for (const key of keys) {
    const parsed = parseWatchKey(key);
    const game = parsed && bySlug.get(parsed.slug);
    const series = game?.series.find((s) => s.key === parsed!.family);
    if (!game || !series) continue;
    const track = parsed!.edition === null ? series : series.editions.find((e) => e.name === parsed!.edition);
    if (!track) continue;
    items.push({
      key,
      slug: game.slug,
      title: game.title,
      coverUrl: game.coverUrl,
      family: series.key,
      storeName: series.storeName,
      label: parsed!.edition ?? series.edition ?? '기본판',
      cur: track.cur,
      base: track.base,
      pct: track.pct,
      low: track.low,
      saleEndsAt: track.saleEndsAt,
    });
  }
  return items;
}

// --- When the next sale may come ---------------------------------------------------

export type SaleOutlook = {
  count: number; // sales seen since tracking began
  since: number; // when tracking began
  typicalPct: number; // the middle discount of those sales
  deepestPct: number;
  gapDays: number | null; // the usual days from one sale's start to the next; null with too few sales
  nextAt: number | null; // the last start plus the usual gap
  onSale: boolean;
  rough: boolean; // estimated from few sales
};

const median = (xs: number[]) => {
  const v = [...xs].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

// How this item has gone on sale so far: how often, and by how much. Null
// before its first sale.
export function saleOutlook(s: Track): SaleOutlook | null {
  if (s.sales.length === 0 || s.changes.length === 0) return null;
  const pcts = s.sales.map((p) => {
    const during = s.changes.filter((c) => c.t >= p.s && (p.e === null || c.t < p.e) && c.price < c.base);
    return Math.max(0, ...during.map((c) => Math.round((1 - c.price / c.base) * 100)));
  });
  const starts = s.sales.map((p) => p.s);
  const gaps = starts.slice(1).map((t, i) => (t - starts[i]) / DAY);
  const gapDays = gaps.length > 0 ? Math.round(median(gaps)) : null;
  return {
    count: s.sales.length,
    since: s.changes[0].t,
    typicalPct: Math.round(median(pcts)),
    deepestPct: Math.max(...pcts),
    gapDays,
    nextAt: gapDays === null ? null : starts.at(-1)! + gapDays * DAY,
    onSale: s.sales.at(-1)!.e === null,
    rough: s.sales.length < 4,
  };
}

// --- Release calendar ----------------------------------------------------------------

export type FirstSale = { days: number; pct: number; storeName: string };
export type Calendar = {
  upcoming: { month: string; games: GameView[] }[]; // month as "YYYY-MM", soonest first
  recent: { game: GameView; firstSale: FirstSale | null }[]; // released in the last 90 days, newest first
  usualDaysToSale: number | null; // middle wait from release to first discount, when there are enough games to say
  samples: number;
};

const kstDay = (t: number) => fmtDay(t).replaceAll('.', '-');
const releaseTime = (date: string) => new Date(`${date}T00:00:00+09:00`).getTime();

// The first discount on any store after release, for a game tracked from its
// release on (otherwise an earlier sale may have been missed).
export function firstSaleAfterRelease(game: GameView): FirstSale | null {
  if (!game.releaseDate) return null;
  const released = releaseTime(game.releaseDate);
  let best: FirstSale | null = null;
  for (const s of comparable(game.series)) {
    if (s.changes[0].t > released + 2 * DAY) continue;
    const sale = s.changes.find((c) => c.kind === 'sale' && c.t >= released && c.price < c.base);
    if (!sale) continue;
    const days = Math.max(0, Math.round((sale.t - released) / DAY));
    if (!best || days < best.days) best = { days, pct: Math.round((1 - sale.price / sale.base) * 100), storeName: s.storeName };
  }
  return best;
}

// Out in Korea by today. Games without a known date count as out. Until its
// release a game is listed only on the upcoming page, not with priced games.
export function isReleased(game: GameView, now: number): boolean {
  return !game.releaseDate || game.releaseDate <= kstDay(now);
}

export function releaseCalendar(games: GameView[], now: number): Calendar {
  const today = kstDay(now);
  const upcoming = games
    .filter((g) => !isReleased(g, now))
    .sort((a, b) => a.releaseDate!.localeCompare(b.releaseDate!) || a.title.localeCompare(b.title, 'ko'));
  const months: Calendar['upcoming'] = [];
  for (const g of upcoming) {
    const month = g.releaseDate!.slice(0, 7);
    if (months.at(-1)?.month !== month) months.push({ month, games: [] });
    months.at(-1)!.games.push(g);
  }
  const from = kstDay(now - 90 * DAY);
  const recent = games
    .filter((g) => g.releaseDate && g.releaseDate <= today && g.releaseDate >= from)
    .sort((a, b) => b.releaseDate!.localeCompare(a.releaseDate!))
    .map((game) => ({ game, firstSale: firstSaleAfterRelease(game) }));
  const waits = games.map(firstSaleAfterRelease).filter((x): x is FirstSale => x !== null).map((x) => x.days);
  return { upcoming: months, recent, usualDaysToSale: waits.length >= 3 ? Math.round(median(waits)) : null, samples: waits.length };
}

// The per-store sale pages, by address.
export const SALE_STORES: { family: Family; path: string; name: string }[] = [
  { family: 'ps', path: 'ps', name: 'PS 스토어' },
  { family: 'sw', path: 'nintendo', name: '닌텐도 e숍' },
  { family: 'xb', path: 'xbox', name: 'Xbox 스토어' },
];

export type SaleItem = { game: GameView; series: Series };

// Released games on sale now, biggest discount first. For one store, that
// store's price; for all stores, the cheapest store that has the game on sale.
export function saleList(games: GameView[], family: Family | null, now: number): SaleItem[] {
  const items: SaleItem[] = [];
  for (const game of games) {
    if (!isReleased(game, now)) continue;
    const stores = family ? game.series.filter((s) => s.key === family) : comparable(game.series);
    const onSale = stores
      .filter((s) => s.pct > 0 && (s.saleEndsAt === null || s.saleEndsAt > now))
      .sort((a, b) => a.cur - b.cur);
    if (onSale[0]) items.push({ game, series: onSale[0] });
  }
  return items.sort((a, b) => b.series.pct - a.series.pct || a.series.cur - b.series.cur || a.game.title.localeCompare(b.game.title, 'ko'));
}

// What a price comes to when paid with a store gift card bought `rate`% below
// face value, to the nearest 10 won. Null without a usable rate.
export function giftPrice(price: number, rate: number | undefined): number | null {
  if (!rate || !(rate > 0 && rate < 100)) return null;
  return Math.round((price * (1 - rate / 100)) / 10) * 10;
}
