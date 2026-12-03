// Share images (the picture a link shows in messengers and communities),
// drawn on request with next/og.
import { USER_AGENT } from '@/collectors/discovery/sources';

export const OG_SIZE = { width: 1200, height: 630 };

// Korean text needs a Korean font. Google Fonts sends just the letters asked
// for, as TrueType when the client is not a browser (the drawing library does
// not read WOFF2).
async function googleFont(family: string, weight: number, text: string): Promise<ArrayBuffer | null> {
  try {
    const url = `https://fonts.googleapis.com/css2?family=${family}:wght@${weight}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(url, { signal: AbortSignal.timeout(5000) })).text();
    const src = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!src) return null;
    const res = await fetch(src, { signal: AbortSignal.timeout(5000) });
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export async function ogFonts(text: string) {
  const letters = [...new Set(text + '0123456789,.-%₩·GPtracker')].join('');
  const [plex, han] = await Promise.all([googleFont('IBM+Plex+Sans+KR', 700, letters), googleFont('Black+Han+Sans', 400, letters)]);
  const fonts: { name: string; data: ArrayBuffer; weight: 400 | 700; style: 'normal' }[] = [];
  if (plex) fonts.push({ name: 'Plex', data: plex, weight: 700, style: 'normal' });
  if (han) fonts.push({ name: 'Han', data: han, weight: 400, style: 'normal' });
  return fonts;
}

// A cover as an embeddable picture, or null when it cannot be had or is in a
// format the drawing library does not read.
export async function coverData(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(5000) });
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !/image\/(png|jpe?g)/.test(type)) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length > 4_000_000) return null;
    return `data:${type.split(';')[0]};base64,${bytes.toString('base64')}`;
  } catch {
    return null;
  }
}

export const OG_COLORS = { bg: '#12171D', surface: '#1A2129', ink: '#E8EDF2', muted: '#93A0AD', ps: '#6C93F0', sw: '#F06A5F', xb: '#5FC06D', hl: '#FFD84D', good: '#4CC17D' };

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', fontFamily: 'Han', fontSize: size, color: OG_COLORS.ink }}>
      <span>GP</span>
      <span style={{ color: OG_COLORS.ps }}>tracker</span>
    </div>
  );
}
