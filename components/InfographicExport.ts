"use client";

/**
 * 동선지도 SVG → PNG (브라우저 캔버스, 서버 호출 없음 · Workers CPU 0)
 * - 캔버스 재인코딩이라 PNG 메타데이터에 원본 데이터·사용자 정보가 남지 않는다.
 */

export interface PngExportOptions {
  /** 저장할 PNG 픽셀 크기 */
  width: number;
  height: number;
  /** 첫 픽셀 배경색 (템플릿 배경) */
  background?: string;
}

export async function svgElementToPng(svg: SVGSVGElement, opts: PngExportOptions): Promise<Blob> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(opts.width));
  clone.setAttribute("height", String(opts.height));
  clone.removeAttribute("class");
  clone.removeAttribute("style");
  clone.setAttribute("style", `width:${opts.width}px;height:${opts.height}px`);

  const xml = new XMLSerializer().serializeToString(clone);
  const svgUrl = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    img.decoding = "sync";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("SVG를 이미지로 읽지 못했어요."));
      img.src = svgUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = opts.width;
    canvas.height = opts.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("캔버스를 만들지 못했어요.");
    if (opts.background) {
      ctx.fillStyle = opts.background;
      ctx.fillRect(0, 0, opts.width, opts.height);
    }
    ctx.drawImage(img, 0, 0, opts.width, opts.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG 변환에 실패했어요."))), "image/png");
    });
    return blob;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
