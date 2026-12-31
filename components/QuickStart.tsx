"use client";

import { useState } from "react";
import { quickStartHref } from "@/lib/resume";
import { POPULAR_DESTINATIONS } from "@/lib/discovery";

/**
 * 컴포저 빠른 시작 — 최신 AI 앱의 한 줄 입력(composer) 패턴.
 * 목적지 한 줄이면 새 여행 폼에 목적지·제목이 채워진 채로 도착한다.
 */
export default function QuickStart() {
  const [dest, setDest] = useState("");
  const go = (value: string) => {
    window.location.href = quickStartHref(value);
  };

  return (
    <form
      className="home-composer"
      onSubmit={(e) => {
        e.preventDefault();
        go(dest);
      }}
    >
      <label className="sr-only" htmlFor="quick-start-dest">
        어디로 떠나세요?
      </label>
      <div className="home-composer-row">
        <input
          id="quick-start-dest"
          type="text"
          value={dest}
          onChange={(e) => setDest(e.target.value)}
          placeholder="어디로 떠나세요? (예: 오사카)"
          autoComplete="off"
          enterKeyHint="go"
          className="home-composer-input"
        />
        <button type="submit" className="home-composer-submit" aria-label="이 목적지로 여행 만들기">
          만들기
        </button>
      </div>
      <div className="home-discovery-chips" aria-label="인기 목적지로 바로 시작">
        {POPULAR_DESTINATIONS.slice(0, 6).map((d) => (
          <button key={d} type="button" className="home-discovery-chip" onClick={() => go(d)}>
            {d}
          </button>
        ))}
      </div>
    </form>
  );
}
