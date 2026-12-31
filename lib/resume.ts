/** 이어하기·빠른 시작 — 최신 AI 앱의 Home(시작/이어하기) 패턴을 여행에 맞춘 순수 함수 */

export interface ResumeTrip {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  href: string;
}

const TRIP_KEY_PREFIX = "travel-project:trip:";

/** localStorage에 미러된 여행 상태들에서 이어할 여행을 고른다 (다가오는 여행 우선, 그다음 최근 날짜) */
export function pickResumeTrip(
  entries: Array<[string, string]>,
  todayIso: string,
): ResumeTrip | null {
  const trips: ResumeTrip[] = [];
  for (const [key, raw] of entries) {
    if (!key.startsWith(TRIP_KEY_PREFIX)) continue;
    try {
      const state = JSON.parse(raw) as { trip?: { id?: string; title?: string; startDate?: string; endDate?: string } };
      const t = state.trip;
      if (!t?.id || !t.title?.trim()) continue;
      trips.push({
        id: t.id,
        title: t.title.trim(),
        startDate: t.startDate ?? "",
        endDate: t.endDate ?? "",
        href: `/app/trips/${encodeURIComponent(t.id)}`,
      });
    } catch {
      // 깨진 미러는 건너뛴다
    }
  }
  if (trips.length === 0) return null;
  const upcoming = trips
    .filter((t) => t.endDate >= todayIso)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (upcoming.length > 0) return upcoming[0];
  return trips.sort((a, b) => b.endDate.localeCompare(a.endDate))[0];
}

/** 컴포저 빠른 시작 — 목적지 한 줄로 새 여행 폼까지 (목적지·제목 미리 채움) */
export function quickStartHref(destination: string): string {
  const dest = destination.trim().slice(0, 40);
  if (!dest) return "/app?new=1";
  return `/app?new=1&dest=${encodeURIComponent(dest)}`;
}

/** D-day 라벨 — 출발 전 D-n, 여행 중, 지난 여행은 표시 안 함 */
export function ddayLabel(days: number, nights: number | null): string | null {
  if (days > 0) return `D-${days}`;
  if (nights !== null && days >= -nights) return "여행 중";
  return null;
}
