"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * 공유한 여행 카드 — 모바일은 옆으로 넘기는 스냅 캐러셀(다음 카드 살짝 보임+점 표시),
 * PC는 카드 피드 그리드. CSS가 너비별로 전환한다.
 */
export default function SharedTripCards({ children, count }: { children: ReactNode; count: number }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const onScroll = () => {
      const card = track.querySelector<HTMLElement>(".shared-card");
      if (!card) return;
      const step = card.offsetWidth + 12;
      setIndex(Math.max(0, Math.min(count - 1, Math.round(track.scrollLeft / step))));
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => track.removeEventListener("scroll", onScroll);
  }, [count]);

  const go = (i: number) => {
    const track = trackRef.current;
    const card = track?.querySelector<HTMLElement>(".shared-card");
    if (!track || !card) return;
    track.scrollTo({ left: i * (card.offsetWidth + 12), behavior: "smooth" });
  };

  return (
    <div className="shared-cards">
      <div ref={trackRef} className="shared-track" role="region" aria-label="공유한 여행 카드, 옆으로 넘겨 보기">
        {children}
      </div>
      <div className="shared-dots" aria-label="카드 위치">
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" aria-label={`${i + 1}번째 카드로 이동`} aria-current={index === i} className={index === i ? "is-on" : ""} onClick={() => go(i)} />
        ))}
      </div>
    </div>
  );
}
