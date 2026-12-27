"use client";

import { referenceLinks } from "@/lib/reference-search";

interface Props {
  /** 장소·도시 이름 */
  place: string;
  /** 도시·지역 같은 맥락 (검색어 정확도용) */
  context?: string | null;
  /** 제목 표시 여부 */
  showTitle?: boolean;
  className?: string;
}

/**
 * 여행 참고자료 검색 — 블로그 후기·맛집·일정·지도를 새 탭으로 연다.
 * 계획 화면(핀 팝업, 구간 편집, 검색 결과)에서 공통으로 쓴다.
 */
export default function ReferenceLinks({ place, context, showTitle = true, className = "" }: Props) {
  const links = referenceLinks(place, context);
  if (links.length === 0) return null;
  return (
    <div className={className} data-testid="reference-links">
      {showTitle ? (
        <p className="text-xs font-bold" style={{ color: "var(--muted)" }}>
          여행 참고자료 찾기
        </p>
      ) : null}
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {links.map((l) => (
          <a
            key={l.id}
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center rounded-full border border-[var(--line)] bg-white px-3 py-1.5 text-[13px] font-bold hover:bg-[var(--paper)]"
            data-reference-kind={l.kind}
          >
            {l.label} <span aria-hidden>↗</span>
          </a>
        ))}
      </div>
    </div>
  );
}
