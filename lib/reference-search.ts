/**
 * 여행 참고자료 검색 링크 (블로그 후기·맛집·일정 등)
 *
 * 계획 중인 장소·도시에서 바로 외부 후기를 찾아볼 수 있게 검색 딥링크만 만든다.
 * 외부 콘텐츠를 긁어오지 않으므로 저작권·API 키 문제가 없고, 새 탭으로 열린다.
 */

export type ReferenceKind = "blog" | "food" | "plan" | "map" | "web";

export interface ReferenceLink {
  id: string;
  kind: ReferenceKind;
  label: string;
  url: string;
}

const enc = encodeURIComponent;

function clean(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

/**
 * 장소/도시 이름으로 참고자료 검색 링크 묶음을 만든다.
 * - 네이버 블로그 후기 (한국 여행 후기의 주 출처)
 * - 네이버 맛집·카페
 * - 네이버 여행 일정·코스
 * - 구글 지도 (위치·평점·사진)
 * - 구글 웹 검색
 * 이름이 비어 있으면 빈 배열.
 */
export function referenceLinks(place: string | null | undefined, context?: string | null): ReferenceLink[] {
  const name = clean(place);
  if (!name) return [];
  const ctx = clean(context);
  const base = ctx && !name.includes(ctx) ? `${ctx} ${name}` : name;
  return [
    {
      id: "naver-blog",
      kind: "blog",
      label: "네이버 블로그 후기",
      url: `https://search.naver.com/search.naver?where=blog&query=${enc(`${base} 여행 후기`)}`,
    },
    {
      id: "naver-food",
      kind: "food",
      label: "맛집·카페 후기",
      url: `https://search.naver.com/search.naver?where=blog&query=${enc(`${base} 맛집`)}`,
    },
    {
      id: "naver-plan",
      kind: "plan",
      label: "일정·코스 참고",
      url: `https://search.naver.com/search.naver?where=nexearch&query=${enc(`${base} 여행 일정 코스`)}`,
    },
    {
      id: "google-maps",
      kind: "map",
      label: "구글 지도에서 보기",
      url: `https://www.google.com/maps/search/?api=1&query=${enc(base)}`,
    },
    {
      id: "google-web",
      kind: "web",
      label: "구글 검색",
      url: `https://www.google.com/search?q=${enc(`${base} 여행 후기`)}`,
    },
  ];
}
