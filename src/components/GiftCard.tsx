'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { giftPrice, type Family } from '@/lib/view';

// Each visitor's gift card discount per store (percent off face value), kept
// in this browser only.
const KEY = 'gptracker_giftcard';
const EVENT = 'gptracker-giftcard';
export type GiftRates = Partial<Record<Family, number>>;

const won = (n: number) => '₩' + n.toLocaleString('ko-KR');

function read(): string {
  try {
    return localStorage.getItem(KEY) ?? '{}';
  } catch {
    return '{}';
  }
}

function parse(raw: string): GiftRates {
  try {
    const v = JSON.parse(raw);
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

export function useGiftRates(): GiftRates {
  // The raw string is the snapshot, so the same settings give the same value.
  return parse(useSyncExternalStore(subscribe, read, () => '{}'));
}

export function saveGiftRates(rates: GiftRates) {
  try {
    localStorage.setItem(KEY, JSON.stringify(rates));
  } catch {
    // Private browsing: the setting lasts until the page is closed.
  }
  window.dispatchEvent(new Event(EVENT));
}

// "기프트카드로 ₩64,220" under a price, once the visitor has set a rate for that store.
// `inLink`: drawn inside another link, so as plain text.
export function GiftPrice({ family, price, setup = false, inLink = false }: { family: Family; price: number; setup?: boolean; inLink?: boolean }) {
  const rates = useGiftRates();
  const paid = giftPrice(price, rates[family]);
  if (paid === null) {
    return setup ? (
      <Link className="gift-set" href="/giftcard">
        기프트카드 실구매가 보기
      </Link>
    ) : null;
  }
  const title = `기프트카드 ${rates[family]}% 할인 기준`;
  const text = (
    <>
      기프트카드로 <b>{won(paid)}</b>
    </>
  );
  return inLink ? (
    <span className="gift" title={title}>
      {text}
    </span>
  ) : (
    <Link className="gift" href="/giftcard" title={title}>
      {text}
    </Link>
  );
}

const STORES: { family: Family; name: string; card: string }[] = [
  { family: 'ps', name: 'PS 스토어', card: 'PlayStation 기프트카드' },
  { family: 'sw', name: '닌텐도 e숍', card: '닌텐도 e숍 카드' },
  { family: 'xb', name: 'Xbox 스토어', card: 'Xbox 기프트카드' },
];

// The settings form on /giftcard, with a worked example for each store.
export function GiftCardForm() {
  const rates = useGiftRates();
  return (
    <div className="giftform">
      {STORES.map((store) => (
        <RateRow key={store.family} {...store} rates={rates} />
      ))}
    </div>
  );
}

function RateRow({ family, name, card, rates }: (typeof STORES)[number] & { rates: GiftRates }) {
  // What is typed, kept as text so "8." or an empty box can be typed through.
  const [text, setText] = useState<string | null>(null);
  const example = 69800;
  const paid = giftPrice(example, rates[family]);
  return (
    <label className={`gf c-${family}`}>
      <span className="gf-n">
        <i className="dot" />
        {name}
        <small>{card}</small>
      </span>
      <span className="gf-in">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          max={50}
          step={0.5}
          placeholder="0"
          value={text ?? rates[family] ?? ''}
          onChange={(e) => {
            setText(e.target.value);
            const value = parseFloat(e.target.value);
            const next = { ...rates };
            if (value > 0 && value < 100) next[family] = value;
            else delete next[family];
            saveGiftRates(next);
          }}
        />
        % 할인
      </span>
      <span className="gf-ex">
        {paid === null ? (
          <small>할인율을 적으면 계산해요</small>
        ) : (
          <>
            {won(example)} 게임 → <b>{won(paid)}</b>
          </>
        )}
      </span>
    </label>
  );
}
