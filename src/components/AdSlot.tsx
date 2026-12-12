'use client';

import { useEffect, useRef } from 'react';

// A Kakao AdFit banner. Shown only when NEXT_PUBLIC_ADFIT_UNIT is set (the ad
// unit id from adfit.kakao.com); otherwise nothing is drawn.
const UNIT = process.env.NEXT_PUBLIC_ADFIT_UNIT;
const SCRIPT = 'https://t1.daumcdn.net/kas/static/ba.min.js';

export function AdSlot() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!UNIT || !el) return;
    // The AdFit script fills the <ins> next to it when it loads, so it is
    // added again each time the slot appears (also after in-app navigation).
    const ins = document.createElement('ins');
    ins.className = 'kakao_ad_area';
    ins.style.display = 'none';
    ins.setAttribute('data-ad-unit', UNIT);
    ins.setAttribute('data-ad-width', '320');
    ins.setAttribute('data-ad-height', '100');
    const script = document.createElement('script');
    script.async = true;
    script.src = SCRIPT;
    el.append(ins, script);
    return () => el.replaceChildren();
  }, []);
  if (!UNIT) return null;
  return <div className="ad" ref={box} aria-label="광고" />;
}
