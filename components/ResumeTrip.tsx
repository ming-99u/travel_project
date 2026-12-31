"use client";

import { useEffect, useState } from "react";
import { pickResumeTrip, ddayLabel, type ResumeTrip as ResumeTripData } from "@/lib/resume";
import { dateRange, dday, tripNights } from "@/lib/format";

/**
 * 이어하기 카드 — 이 기기에서 편집하던 여행이 있으면 홈에서 바로 복귀.
 * 최신 AI 앱 Home의 "이어하기" 패턴. 없으면 아무것도 그리지 않는다.
 */
export default function ResumeTrip() {
  const [trip, setTrip] = useState<ResumeTripData | null>(null);

  useEffect(() => {
    try {
      const entries: Array<[string, string]> = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (!key) continue;
        const value = window.localStorage.getItem(key);
        if (value) entries.push([key, value]);
      }
      const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
      setTrip(pickResumeTrip(entries, today));
    } catch {
      setTrip(null);
    }
  }, []);

  if (!trip) return null;
  const label =
    trip.startDate && trip.endDate
      ? ddayLabel(dday(trip.startDate), tripNights(trip.startDate, trip.endDate))
      : null;

  return (
    <section className="home-resume" aria-label="이어하기">
      <div className="home-resume-text">
        <p className="home-resume-kicker">이어하기{label ? ` · ${label}` : ""}</p>
        <h2>{trip.title}</h2>
        {trip.startDate && trip.endDate ? (
          <p className="home-resume-period">{dateRange(trip.startDate, trip.endDate)}</p>
        ) : null}
      </div>
      <a href={trip.href} className="home-btn-primary home-resume-cta">
        플래너 이어 열기
      </a>
    </section>
  );
}
