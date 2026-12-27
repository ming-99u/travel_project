"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  COVER_WEBP_QUALITY,
  MAX_COVER_OUTPUT_PX,
  MAX_COVER_SOURCE_BYTES,
  MAX_COVER_UPLOAD_BYTES,
} from "@/lib/media";

export interface PickedCover {
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
}

interface Props {
  /** 이미 저장된 커버 주소(/media/covers/... 또는 외부 URL) */
  savedUrl: string | null;
  /** 방금 고른(아직 저장 전) 커버 */
  picked: PickedCover | null;
  /** 저장된 커버를 빼기로 했는지 */
  savedRemoved: boolean;
  disabled?: boolean;
  onPicked: (next: PickedCover | null) => void;
  onRemoveSaved: () => void;
}

function errorText(err: unknown): string {
  const code = err instanceof Error ? err.message : "";
  if (code === "not_image") return "이미지 파일만 올릴 수 있어요.";
  if (code === "too_large") return "이미지가 너무 커요. 5MB 이하로 줄여 주세요.";
  if (code === "source_too_large") return "원본 이미지가 너무 커요(최대 25MB). 크기를 줄여 다시 골라 주세요.";
  if (code === "decode_failed") return "이미지를 불러오지 못했어요. 다른 파일로 시도해 주세요.";
  return "이미지를 처리하지 못했어요. 다른 파일로 시도해 주세요.";
}

/**
 * 브라우저에서 커버 이미지를 자동으로 정리한다.
 * - 긴 변이 1600px 을 넘으면 비율을 유지하며 줄인다.
 * - canvas 에 다시 그려 WebP 로 인코딩하므로 EXIF(촬영 위치·기기 정보)가 전부 사라진다.
 */
export async function prepareCoverImage(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  if (!file.type.startsWith("image/")) throw new Error("not_image");
  if (file.size > MAX_COVER_SOURCE_BYTES) throw new Error("source_too_large");

  let source: ImageBitmap | HTMLImageElement;
  let sw = 0;
  let sh = 0;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    source = bmp;
    sw = bmp.width;
    sh = bmp.height;
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("decode_failed"));
        el.src = url;
      });
      source = img;
      sw = img.naturalWidth;
      sh = img.naturalHeight;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  if (!sw || !sh) throw new Error("decode_failed");

  const scale = Math.min(1, MAX_COVER_OUTPUT_PX / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("canvas_unavailable");
  g.drawImage(source as CanvasImageSource, 0, 0, w, h);
  if (typeof ImageBitmap !== "undefined" && source instanceof ImageBitmap) source.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", COVER_WEBP_QUALITY));
  if (!blob) throw new Error("encode_failed");
  if (blob.size > MAX_COVER_UPLOAD_BYTES) throw new Error("too_large");
  return { blob, width: w, height: h };
}

/** 여행기 글 편집기의 커버 이미지 고르기 — 끌어다 놓기 또는 클릭 선택 → 자동 리사이즈·WebP 변환 */
export default function CoverUploader({ savedUrl, picked, savedRemoved, disabled = false, onPicked, onRemoveSaved }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const madeUrls = useRef<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      for (const u of madeUrls.current) URL.revokeObjectURL(u);
      madeUrls.current = [];
    };
  }, []);

  const displayUrl = picked?.previewUrl ?? (savedRemoved ? null : savedUrl);

  const handleFile = useCallback(
    async (file: File | null | undefined) => {
      if (!file) return;
      setError("");
      setProcessing(true);
      try {
        const out = await prepareCoverImage(file);
        const previewUrl = URL.createObjectURL(out.blob);
        madeUrls.current.push(previewUrl);
        onPicked({ blob: out.blob, previewUrl, width: out.width, height: out.height });
      } catch (e) {
        setError(errorText(e));
      } finally {
        setProcessing(false);
      }
    },
    [onPicked],
  );

  const openPicker = () => {
    if (disabled || processing) return;
    inputRef.current?.click();
  };

  const remove = () => {
    setError("");
    if (picked) {
      URL.revokeObjectURL(picked.previewUrl);
      madeUrls.current = madeUrls.current.filter((u) => u !== picked.previewUrl);
      onPicked(null);
    } else {
      onRemoveSaved();
    }
  };

  const busy = disabled || processing;

  return (
    <div className="md:col-span-2" data-testid="post-cover">
      <span className="label">커버 이미지 (선택)</span>
      <div
        className={`mt-1 overflow-hidden rounded-xl border transition ${
          dragging ? "border-[var(--teal)] bg-[var(--paper)]" : "border-dashed border-[var(--line)] bg-[var(--paper)]/60"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (busy) return;
          void handleFile(e.dataTransfer.files?.[0]);
        }}
        data-testid="post-cover-drop"
      >
        {displayUrl ? (
          <div className="flex flex-col gap-2 p-2 sm:flex-row sm:items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={displayUrl}
              alt="커버 이미지 미리보기"
              className="h-28 w-full rounded-lg object-cover sm:w-48"
              data-testid="post-cover-preview"
            />
            <div className="min-w-0 grow text-xs">
              <p className="font-bold">커버 이미지</p>
              <p className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
                {picked
                  ? `${picked.width}×${picked.height} · ${Math.max(1, Math.round(picked.blob.size / 1024))}KB WebP · 저장을 누르면 함께 올라가요`
                  : "공개 글 맨 위와 공유 미리보기에 이 이미지가 보여요"}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <button type="button" className="btn-ghost px-3 py-1 text-xs" onClick={openPicker} disabled={busy} data-testid="post-cover-change">
                  {processing ? "바꾸는 중…" : "다른 이미지로 바꾸기"}
                </button>
                <button type="button" className="text-xs text-red-700 underline" onClick={remove} disabled={busy} data-testid="post-cover-remove">
                  커버 빼기
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="flex w-full flex-col items-center gap-1 px-4 py-6 text-center text-xs"
            onClick={openPicker}
            disabled={busy}
            data-testid="post-cover-pick"
          >
            <span className="text-sm font-bold">{processing ? "이미지를 줄이는 중…" : "커버 이미지 고르기"}</span>
            <span style={{ color: "var(--muted)" }}>
              끌어다 놓거나 눌러서 선택 · 최대 1600px WebP로 자동 변환하고 촬영 위치 정보를 지워요
            </span>
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/webp,image/png,image/jpeg,image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          void handleFile(f);
        }}
        data-testid="post-cover-input"
      />
      {error ? (
        <p className="mt-1 text-[11px] text-red-700" role="alert" data-testid="post-cover-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
