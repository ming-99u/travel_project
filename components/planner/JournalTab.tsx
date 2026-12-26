"use client";

import type { TripState } from "@/lib/types";
import PostsTab from "@/components/planner/PostsTab";
import PublishTab from "@/components/planner/PublishTab";

interface Props {
  state: TripState;
  update: (mutator: (draft: TripState) => void) => void;
  tripId: string;
  tripSlug: string;
  onCountChange?: (n: number) => void;
}

/** 여행기 탭 — 여행별 블로그 글 + 공개 페이지·제휴 설정(예전 발행 센터) */
export default function JournalTab({ state, update, tripId, tripSlug, onCountChange }: Props) {
  return (
    <div className="space-y-5" data-testid="journal-tab">
      <PostsTab tripId={tripId} tripSlug={tripSlug} dayCount={state.days.length} onCountChange={onCountChange} />
      <details className="card p-4 md:p-5" data-testid="journal-publish">
        <summary className="cursor-pointer text-sm font-bold">공개 페이지 설정 · 제휴 링크</summary>
        <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
          공개로 보여질 내용이 준비됐는지 확인하고, 제휴 링크가 있으면 대가성 문구를 자동으로 붙여요.
        </p>
        <div className="mt-4">
          <PublishTab state={state} update={update} />
        </div>
      </details>
    </div>
  );
}
