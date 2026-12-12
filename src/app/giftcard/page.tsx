import type { Metadata } from 'next';
import { GiftCardForm } from '@/components/GiftCard';

export const metadata: Metadata = {
  title: '기프트카드 실구매가 계산',
  description:
    'PlayStation 기프트카드, 닌텐도 e숍 카드, Xbox 기프트카드를 할인가에 샀을 때 게임을 실제로 얼마에 사는지 계산해요. 할인율을 적어 두면 모든 게임 가격 옆에 실구매가가 보여요.',
  alternates: { canonical: '/giftcard' },
};

export default function GiftCardPage() {
  return (
    <main className="home narrow">
      <h1 className="page-h">기프트카드 실구매가</h1>
      <p className="lead">
        스토어 기프트카드를 액면가보다 싸게 사서 결제하면 실제로 내는 돈이 줄어요. 내가 기프트카드를 사는 곳의 할인율을 적어 두면, 게임 페이지와 세일
        목록의 가격 옆에 <b>기프트카드 실구매가</b>가 함께 보여요.
      </p>
      <GiftCardForm />
      <ul className="notes">
        <li>설정은 이 기기의 브라우저에만 저장돼요. 서버로 보내지 않아요.</li>
        <li>할인율은 카드를 산 가격 기준이에요. 예를 들어 5만 원 카드를 46,000원에 샀다면 8%예요.</li>
        <li>기프트카드는 정해진 금액 단위로 팔아서, 쓰고 남은 금액은 스토어 지갑에 남아요. 다음 구매 때 쓸 수 있어요.</li>
      </ul>
    </main>
  );
}
