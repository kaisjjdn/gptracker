import type { Metadata } from 'next';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { Cover } from '@/components/Cover';
import { loadCatalog } from '@/lib/catalog';
import { comparable, releaseCalendar, type FirstSale, type GameView } from '@/lib/view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '출시 예정 게임',
  description: 'PS 스토어, 닌텐도 e숍, Xbox 스토어에 출시 예정인 게임의 예약 구매 가격과 최근 출시작이 첫 할인까지 걸린 기간을 확인하세요.',
  alternates: { canonical: '/upcoming' },
};

const won = (n: number) => '₩' + n.toLocaleString('ko-KR');
const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];

function dateParts(date: string) {
  const [, m, d] = date.split('-').map(Number);
  const weekday = WEEKDAY[new Date(`${date}T12:00:00+09:00`).getUTCDay()]; // noon in Korea is the same day in UTC
  return { m, d, weekday };
}

// The cheapest store selling the plain game, for one price per row.
function cheapest(game: GameView) {
  return [...comparable(game.series)].sort((a, b) => a.cur - b.cur)[0];
}

function Row({ game, sub }: { game: GameView; sub?: ReactNode }) {
  const { m, d, weekday } = dateParts(game.releaseDate!);
  const best = cheapest(game);
  return (
    <li>
      <Link href={`/games/${game.slug}`}>
        <span className="cal-date">
          <b>
            {m}.{d}
          </b>
          {weekday}요일
        </span>
        <Cover title={game.title} slug={game.slug} url={game.coverUrl} />
        <span className="cal-t">
          <b>{game.title}</b>
          <small>
            {game.series.map((s) => (
              <span key={s.key} style={{ marginRight: 8 } as CSSProperties}>
                <i className={`dot c-${s.key}`} />
                {s.chip}
              </span>
            ))}
          </small>
        </span>
        <span className="cal-p">
          <span className="num">{won(best.cur)}</span>
          {sub ?? <small>{best.storeName}</small>}
        </span>
      </Link>
    </li>
  );
}

// A first sale is only known for games tracked since release; for others, say
// what is on now.
function firstSaleText(game: GameView, f: FirstSale | null) {
  if (!f) {
    const best = cheapest(game);
    return <small>{best.pct > 0 ? `지금 -${best.pct}% 세일 중` : best.storeName}</small>;
  }
  return (
    <small>
      <span className="good">{f.days === 0 ? '출시 당일' : `출시 ${f.days}일 만에`}</span> 첫 할인 -{f.pct}%
    </small>
  );
}

export default async function UpcomingPage() {
  const cal = releaseCalendar(await loadCatalog(), Date.now());
  const count = cal.upcoming.reduce((n, m) => n + m.games.length, 0);
  return (
    <main className="home narrow cal">
      <h1 className="page-h">출시 예정</h1>
      <p className="lead">
        추적 중인 게임 가운데 <b>{count}개</b>가 출시를 앞두고 있어요. 가격은 지금 예약 구매할 수 있는 가장 싼 스토어 기준이에요.
        {cal.usualDaysToSale !== null && (
          <>
            {' '}
            출시일부터 추적한 게임 {cal.samples}개는 출시 후 보통 <b>{cal.usualDaysToSale}일</b> 만에 첫 할인을 했어요.
          </>
        )}
      </p>
      {cal.upcoming.length === 0 && <p className="empty">지금은 출시 예정인 게임이 없어요.</p>}
      {cal.upcoming.map(({ month, games }) => {
        const [y, m] = month.split('-').map(Number);
        return (
          <section key={month}>
            <h2>
              {y}년 {m}월 <small className="count">{games.length}개</small>
            </h2>
            <ul className="cal-list">
              {games.map((g) => (
                <Row key={g.slug} game={g} />
              ))}
            </ul>
          </section>
        );
      })}
      {cal.recent.length > 0 && (
        <section>
          <h2>최근 90일 출시작</h2>
          <ul className="cal-list">
            {cal.recent.map(({ game, firstSale }) => (
              <Row key={game.slug} game={game} sub={firstSaleText(game, firstSale)} />
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
