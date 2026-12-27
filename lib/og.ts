/**
 * 공유 미리보기(OG·Twitter) 기본 대표 이미지.
 * public/og-default.png (1200×630) — 홈 카드 좌측 대표 비주얼과 같은 그림을 쓴다.
 */
export const DEFAULT_OG_IMAGE_PATH = "/og-default.png";
export const DEFAULT_OG_IMAGE = {
  url: DEFAULT_OG_IMAGE_PATH,
  width: 1200,
  height: 630,
  alt: "트래블모아 — 여행 계획을 동선 한 장으로",
} as const;
