import Link from 'next/link';
import type { CSSProperties } from 'react';
import { AdSlot } from '@/components/AdSlot';
import { Cover } from '@/components/Cover';
import { GiftPrice } from '@/components/GiftCard';
import { atLow, fmtDay, SALE_STORES, type Family, type SaleItem } from '@/lib/view';

const won = (n: number) => '₩' + n.toLocaleString('ko-KR');
const DAY = 86_400_000;

// "12월 15일까지", or how soon it ends when that is within three days.
function endsText(endsAt: number | null, now: number) {
  if (endsAt === null) return null;
  const left = endsAt - now;
  const [, m, d] = fmtDay(endsAt).split('.');
  if (left <= DAY) return <span className="soon">오늘·내일 종료</span>;
  if (left <= 3 * DAY) return <span className="soon">{Math.ceil(left / DAY)}일 남음</span>;
  return `${Number(m)}월 ${Number(d)}일까지`;
}

export function SalePage({ family, items, now }: { family: Family | null; items: SaleItem[]; now: number }) {
  const store = SALE_STORES.find((s) => s.family === family);
  const [y, m, d] = fmtDay(now).split('.').map(Number);
  const where = store ? store.name : 'PS 스토어·닌텐도 e숍·Xbox 스토어';
  const lows = items.filter((i) => atLow(i.series)).length;
  const deepest = items[0]?.series.pct ?? 0;
  return (
    <main className="home narrow cal sales">
      <nav className="filters" aria-label="스토어">
        <Link href="/sales" aria-current={family === null}>
          전체
        </Link>
        {SALE_STORES.map((s) => (
          <Link key={s.path} href={`/sales/${s.path}`} aria-current={s.family === family}>
            {s.name}
          </Link>
        ))}
      </nav>
      <h1 className="page-h">{store ? `${store.name} 세일` : '지금 세일 중인 게임'}</h1>
      <p className="lead">
        {y}년 {m}월 {d}일 기준, {where}에서 <b>{items.length}개</b> 게임이 할인 중이에요.
        {items.length > 0 && (
          <>
            {' '}
            최대 할인율은 <b>{deepest}%</b>이고, <b>{lows}개</b>는 기록상 역대 최저가예요.
          </>
        )}
        {!store && ' 같은 게임을 여러 스토어에서 팔면 가장 싼 곳을 보여 줘요.'}
      </p>
      <AdSlot />
      {items.length === 0 ? (
        <p className="empty">지금은 세일 중인 게임이 없어요.</p>
      ) : (
        <ul className="cal-list">
          {items.map(({ game, series: s }) => (
            <li key={game.slug}>
              <Link href={`/games/${game.slug}?p=${s.key}`} style={{ '--pc': `var(--${s.key})` } as CSSProperties}>
                <span className="sale-pct num">-{s.pct}%</span>
                <Cover title={game.title} slug={game.slug} url={game.coverUrl} />
                <span className="cal-t">
                  <b>{game.title}</b>
                  <small>
                    <span className={`c-${s.key}`}>
                      <i className="dot" />
                    </span>
                    {s.storeName}
                    {s.edition && ` · ${s.edition}`}
                    {atLow(s) && <span className="tag low">역대 최저</span>}
                    {s.saleEndsAt !== null && <> · {endsText(s.saleEndsAt, now)}</>}
                  </small>
                </span>
                <span className="cal-p">
                  <span className="num">{won(s.cur)}</span>
                  <small>
                    <s>{won(s.base)}</s>
                  </small>
                  <GiftPrice family={s.key} price={s.cur} inLink />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
