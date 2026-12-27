/**
 * R2 바인딩 접근 (Cloudflare Workers · OpenNext) — 서버(라우트)에서만 import 한다.
 * MEDIA_PUBLIC: 공개 여행기 커버 이미지 등 누구나 볼 수 있는 파일.
 * 로컬 next dev 에서는 바인딩이 없어 null 을 돌려준다.
 */

export interface R2HttpMetadata {
  contentType?: string;
  cacheControl?: string;
}

export interface R2ObjectBodyLike {
  body: ReadableStream<Uint8Array> | null;
  size?: number;
  etag?: string;
  httpMetadata?: R2HttpMetadata;
  customMetadata?: Record<string, string>;
}

export interface R2BucketLike {
  get(key: string): Promise<R2ObjectBodyLike | null>;
  put(
    key: string,
    value: ArrayBuffer | ArrayBufferView | ReadableStream,
    options?: { httpMetadata?: R2HttpMetadata; customMetadata?: Record<string, string> },
  ): Promise<unknown>;
  delete(key: string | string[]): Promise<void>;
}

export async function getMediaBucket(): Promise<R2BucketLike | null> {
  try {
    const mod = await import("@opennextjs/cloudflare");
    const ctx = await mod.getCloudflareContext({ async: true });
    const env = (await ctx)?.env as { MEDIA_PUBLIC?: R2BucketLike } | undefined;
    return env?.MEDIA_PUBLIC ?? null;
  } catch {
    return null;
  }
}

/** 실패해도 본 작업을 막지 않는 정리용 삭제(고아 객체 청소) */
export async function deleteMediaObjectBestEffort(key: string | null | undefined): Promise<boolean> {
  if (!key) return false;
  try {
    const bucket = await getMediaBucket();
    if (!bucket) return false;
    await bucket.delete(key);
    return true;
  } catch {
    return false;
  }
}
