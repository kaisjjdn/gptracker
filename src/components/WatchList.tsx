'use client';

import Link from 'next/link';
import { useEffect, useState, type CSSProperties } from 'react';
import { fmtDay, type WatchItem } from '@/lib/view';
import { Cover } from './Cover';

const won = (n: number) => '₩' + n.toLocaleString('ko-KR');
const WATCH_KEY = 'gptracker_watch'; // shared with GameDetail

function readWatch(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(WATCH_KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; items: WatchItem[]; missing: number };

// Every price alert saved in this browser, with today's price. Alerts that
// reached their target come first, then those closest to it.
export function WatchList() {
  const [watch, setWatch] = useState<Record<string, number>>({});
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    const saved = readWatch();
    setWatch(saved);
    const keys = Object.keys(saved);
    if (keys.length === 0) {
      setState({ status: 'ready', items: [], missing: 0 });
      return;
    }
    fetch('/api/watch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ keys }) })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(({ items }: { items: WatchItem[] }) => setState({ status: 'ready', items, missing: keys.length - items.length }))
      .catch(() => setState({ status: 'error' }));
  }, []);

  const remove = (key: string) => {
    const { [key]: _removed, ...rest } = watch;
    setWatch(rest);
    try {
      localStorage.setItem(WATCH_KEY, JSON.stringify(rest));
    } catch {
      // Private browsing: removed for this visit only.
    }
    if (state.status === 'ready') setState({ ...state, items: state.items.filter((i) => i.key !== key) });
  };

  if (state.status === 'loading') return <p className="empty">불러오는 중…</p>;
  if (state.status === 'error') return <p className="empty">가격을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>;

  const items = state.items
    .filter((i) => watch[i.key])
    .sort((a, b) => a.cur / watch[a.key] - b.cur / watch[b.key]);
  if (items.length === 0) {
    return (
      <div className="empty">
        <p>아직 가격 알림을 건 게임이 없어요.</p>
        <p>게임 페이지에서 <b>가격 알림 받기</b>를 누르고 목표가를 저장하면 여기에 모여요.</p>
        <p>
          <Link className="btn" href="/">
            게임 둘러보기
          </Link>
        </p>
      </div>
    );
  }
  const hits = items.filter((i) => i.cur <= watch[i.key]).length;

  return (
    <>
      <p className="lead">
        알림 {items.length}개 중 <b>{hits}개</b>가 목표가에 도달했어요. 알림은 이 브라우저에만 저장돼요.
      </p>
      <ul className="watchlist">
        {items.map((i) => {
          const target = watch[i.key];
          const hit = i.cur <= target;
          return (
            <li key={i.key} className={hit ? 'hit-row' : undefined} style={{ '--pc': `var(--${i.family})` } as CSSProperties}>
              <Link className="w-game" href={`/games/${i.slug}?p=${i.family}`}>
                <Cover title={i.title} slug={i.slug} url={i.coverUrl} />
                <span>
                  <b>{i.title}</b>
                  <small>
                    <i className={`dot c-${i.family}`} />
                    {i.storeName} · {i.label}
                  </small>
                </span>
              </Link>
              <span className="w-price">
                <span className="num">{won(i.cur)}</span>
                {i.pct > 0 && <span className="off">-{i.pct}%</span>}
                <small>
                  목표 {won(target)} · {hit ? <b className="hit">도달!</b> : `${won(i.cur - target)} 남음`}
                </small>
                {i.pct > 0 && i.saleEndsAt && <small>세일 {fmtDay(i.saleEndsAt).slice(5)}까지</small>}
              </span>
              <button className="btn w-x" onClick={() => remove(i.key)} aria-label={`${i.title} 알림 해제`}>
                해제
              </button>
            </li>
          );
        })}
      </ul>
      {state.missing > 0 && <p className="note">더는 판매하지 않는 상품의 알림 {state.missing}개는 숨겼어요.</p>}
    </>
  );
}
