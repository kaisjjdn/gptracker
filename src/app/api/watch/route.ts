import { loadCatalog } from '@/lib/catalog';
import { watchItems } from '@/lib/view';

export const dynamic = 'force-dynamic';

// Current prices for the alerts a browser has saved. The alerts themselves
// stay in that browser; it sends only their keys, and nothing is stored here.
export async function POST(request: Request) {
  let keys: unknown;
  try {
    keys = (await request.json())?.keys;
  } catch {
    return Response.json({ error: 'bad request' }, { status: 400 });
  }
  if (!Array.isArray(keys) || !keys.every((k) => typeof k === 'string' && k.length <= 300)) {
    return Response.json({ error: 'keys must be a list of strings' }, { status: 400 });
  }
  const items = watchItems(await loadCatalog(), keys.slice(0, 200));
  return Response.json({ items }, { headers: { 'cache-control': 'no-store' } });
}
