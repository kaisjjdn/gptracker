import type { Metadata } from 'next';
import { WatchList } from '@/components/WatchList';

export const metadata: Metadata = {
  title: '관심 목록',
  description: '가격 알림을 건 게임을 한곳에서 보고, 목표가에 도달했는지 확인하세요.',
  alternates: { canonical: '/watch' },
  robots: { index: false, follow: true }, // each visitor's own list
};

export default function WatchPage() {
  return (
    <main className="home narrow">
      <h1 className="page-h">관심 목록</h1>
      <WatchList />
    </main>
  );
}
