/**
 * 커버 이미지(R2 MEDIA_PUBLIC) 도우미 — 순수 함수만 둔다(클라이언트·서버·테스트 공용).
 * - 브라우저에서 최대 1600px · WebP 로 줄여 올리고(EXIF 자동 제거 — canvas 재인코딩),
 * - 서버는 크기·매직바이트(MIME)를 직접 확인한 뒤 R2 에 저장한다.
 * - 공개 주소는 `/media/<key>` — Workers 라우트(app/media/[...key])가 R2 에서 읽어 준다.
 */

export const MEDIA_URL_PREFIX = "/media/";
export const MAX_COVER_OUTPUT_PX = 1600;
export const COVER_WEBP_QUALITY = 0.82;
/** 최종 업로드 허용 크기(서버·브라우저 공통) */
export const MAX_COVER_UPLOAD_BYTES = 5 * 1024 * 1024;
/** 브라우저에서 원본으로 고를 수 있는 최대 크기(이 이상은 먼저 줄여 달라고 안내) */
export const MAX_COVER_SOURCE_BYTES = 25 * 1024 * 1024;

export type CoverMime = "image/webp" | "image/png" | "image/jpeg";

const MIME_EXT: Record<CoverMime, string> = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
};

const EXT_MIME: Record<string, CoverMime> = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

/** 올라온 파일의 앞부분 매직바이트로 실제 이미지 종류를 판별한다(선언된 Content-Type 은 믿지 않는다) */
export function sniffImageMime(bytes: Uint8Array | ArrayBuffer | null | undefined): CoverMime | null {
  const b = bytes instanceof Uint8Array ? bytes : bytes ? new Uint8Array(bytes) : null;
  if (!b || b.length < 12) return null;
  // WebP: "RIFF" .... "WEBP"
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  // JPEG: FF D8 FF
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  return null;
}

export function extForMime(mime: CoverMime): string {
  return MIME_EXT[mime];
}

export function mimeForExt(ext: string): CoverMime | null {
  return EXT_MIME[(ext || "").toLowerCase()] ?? null;
}

function safeId(s: string): string {
  return (s || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
}

/** R2 객체 키 — 소유자/글별 폴더 + 추측할 수 없는 무작위 파일 이름 */
export function makeCoverKey(tripId: string, postId: string, mime: CoverMime, randomHex: string): string {
  const rand = (randomHex || "").replace(/[^a-f0-9]/gi, "").toLowerCase().slice(0, 32);
  if (!rand || rand.length < 8) throw new Error("random_suffix_required");
  return `covers/${safeId(tripId)}/${safeId(postId)}/${rand}.${extForMime(mime)}`;
}

/** 공개 주소(/media/...)로 쓸 키인지 검사 — 커버 이미지 폴더만 허용하고 경로 탈출(..)을 막는다 */
export function isSafeMediaKey(key: string): boolean {
  if (!key || key.length > 220) return false;
  if (key.includes("..") || key.includes("//") || key.startsWith("/") || key.includes("\0") || key.includes("\\")) return false;
  return /^covers\/[a-z0-9_-]{1,48}\/[a-z0-9_-]{1,48}\/[a-f0-9]{8,32}\.(webp|png|jpg)$/i.test(key);
}

export function buildMediaUrl(key: string): string {
  return `${MEDIA_URL_PREFIX}${key}`;
}

/** 글에 저장된 coverUrl 이 우리 R2 커버 객체를 가리키면 그 키를 돌려준다(외부 URL·잘못된 값은 null) */
export function coverKeyFromUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== "string") return null;
  if (!url.startsWith(MEDIA_URL_PREFIX)) return null;
  const key = url.slice(MEDIA_URL_PREFIX.length);
  return isSafeMediaKey(key) ? key : null;
}

export function isInternalCoverUrl(url: string | null | undefined): boolean {
  return coverKeyFromUrl(url) !== null;
}

/** 글 목록·공개 글·og:image 에서 쓰는 표시 주소 — 내부 /media/ 경로는 사이트 절대 주소로 바꾼다 */
export function publicCoverUrl(url: string | null | undefined, site: string): string | null {
  if (!url || typeof url !== "string") return null;
  const base = (site || "").replace(/\/+$/, "");
  if (url.startsWith(MEDIA_URL_PREFIX)) {
    const key = coverKeyFromUrl(url);
    if (!key) return null;
    return `${base}${MEDIA_URL_PREFIX}${key}`;
  }
  if (/^https?:\/\//i.test(url)) return url;
  return null;
}

/** 글 coverUrl 로 들어올 수 있는 값 — 우리 /media/covers/... 경로 또는 http(s) 주소만 허용 */
export function isAllowedCoverUrl(url: string): boolean {
  if (!url) return false;
  if (isInternalCoverUrl(url)) return true;
  return /^https?:\/\/[^\s]+$/i.test(url) && url.length <= 500;
}
