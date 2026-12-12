import type { Metadata } from 'next';
import { loadCatalog } from '@/lib/catalog';
import { saleList } from '@/lib/view';
import { SalePage } from './SalePage';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '지금 세일 중인 게임',
  description: 'PS 스토어, 닌텐도 e숍, Xbox 스토어에서 지금 할인 중인 게임을 할인율 순으로 모았어요. 세일 종료일과 역대 최저가 여부도 함께 보여요.',
  alternates: { canonical: '/sales' },
};

export default async function SalesPage() {
  const now = Date.now();
  return <SalePage family={null} items={saleList(await loadCatalog(), null, now)} now={now} />;
}
