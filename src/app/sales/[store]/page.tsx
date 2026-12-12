import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { loadCatalog } from '@/lib/catalog';
import { SALE_STORES, saleList } from '@/lib/view';
import { SalePage } from '../SalePage';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ store: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { store: path } = await params;
  const store = SALE_STORES.find((s) => s.path === path);
  if (!store) return {};
  return {
    title: `${store.name} 세일 중인 게임`,
    description: `${store.name}에서 지금 할인 중인 게임을 할인율 순으로 모았어요. 세일 종료일, 정가 대비 할인가, 역대 최저가 여부를 확인하세요.`,
    alternates: { canonical: `/sales/${store.path}` },
  };
}

export default async function StoreSalesPage({ params }: Props) {
  const { store: path } = await params;
  const store = SALE_STORES.find((s) => s.path === path);
  if (!store) notFound();
  const now = Date.now();
  return <SalePage family={store.family} items={saleList(await loadCatalog(), store.family, now)} now={now} />;
}
