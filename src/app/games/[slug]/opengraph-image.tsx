import { ImageResponse } from 'next/og';
import { loadCatalog } from '@/lib/catalog';
import { sized } from '@/lib/image';
import { coverData, Logo, OG_COLORS as C, OG_SIZE, ogFonts } from '@/lib/og';
import { atLow, comparable } from '@/lib/view';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = 'GPtracker 게임 가격';

const won = (n: number) => n.toLocaleString('ko-KR');

// A game's share picture: its cover, where it is cheapest, by how much it is
// off, and whether that is the lowest price on record.
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const game = (await loadCatalog()).find((g) => g.slug === slug);
  if (!game) {
    const fonts = await ogFonts('한국 게임 가격 추적');
    return new ImageResponse(
      (
        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', background: C.bg, color: C.ink, fontFamily: 'Plex' }}>
          <Logo size={96} />
          <div style={{ fontSize: 40, color: C.muted, marginTop: 16 }}>한국 게임 가격 추적</div>
        </div>
      ),
      { ...size, fonts },
    );
  }

  const stores = [...comparable(game.series)].sort((a, b) => a.cur - b.cur);
  const best = stores[0];
  const low = atLow(best);
  const headline = low ? '역대 최저가' : best.pct > 0 ? `${best.pct}% 할인 중` : '현재 최저가';
  const text = [game.title, headline, ...stores.map((s) => s.storeName), '가격 변동 그래프 세일 이력 한국 스토어 기준 원'].join(' ');
  const [fonts, cover] = await Promise.all([ogFonts(text), coverData(game.coverUrl ? sized(game.coverUrl, 600) : null)]);
  const color = { ps: C.ps, sw: C.sw, xb: C.xb };

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: C.bg, color: C.ink, fontFamily: 'Plex', padding: 56, gap: 56 }}>
        <div style={{ width: 460, height: 518, display: 'flex', borderRadius: 28, overflow: 'hidden', background: C.surface, flexShrink: 0 }}>
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} width={460} height={518} style={{ objectFit: 'cover' }} alt="" />
          ) : (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Han', fontSize: 200, color: C.muted }}>
              {game.title[0]}
            </div>
          )}
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <Logo />
          <div style={{ fontSize: game.title.length > 24 ? 44 : 56, lineHeight: 1.2, marginTop: 24, display: 'flex', maxHeight: 140, overflow: 'hidden' }}>{game.title}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 'auto' }}>
            <div style={{ display: 'flex', fontSize: 30, padding: '4px 16px', borderRadius: 10, background: low ? C.hl : best.pct > 0 ? color[best.key] : C.surface, color: low ? '#2A2000' : C.ink }}>
              {headline}
            </div>
            {best.pct > 0 && <div style={{ display: 'flex', fontSize: 30, color: C.muted, textDecoration: 'line-through' }}>{`₩${won(best.base)}`}</div>}
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', marginTop: 8 }}>
            <span style={{ fontSize: 48, marginRight: 6 }}>₩</span>
            <span style={{ fontFamily: 'Han', fontSize: 104, lineHeight: 1 }}>{won(best.cur)}</span>
            <span style={{ fontSize: 30, color: C.muted, marginLeft: 16 }}>{best.storeName}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 22, fontSize: 26, color: C.muted }}>
            {stores.slice(1, 3).map((s) => (
              <div key={s.key} style={{ display: 'flex', alignItems: 'center' }}>
                <div style={{ width: 14, height: 14, borderRadius: 7, background: color[s.key], marginRight: 12 }} />
                {`${s.storeName} ₩${won(s.cur)}${s.pct > 0 ? ` -${s.pct}%` : ''}`}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
