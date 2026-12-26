/**
 * 여행 블로그 글 본문(마크다운) → 안전한 HTML (외부 라이브러리 0)
 * 지원: 제목(#~###), 문단, 줄바꿈, 목록(- / 1.), 인용(>), 구분선(---), 코드 블록(```),
 *       인라인 굵게(**), 기울임(*), 인라인 코드(`), 링크([글](https://...))
 * 모든 원문은 먼저 escapeHtml 한 뒤에만 태그를 붙인다. 허용 링크 프로토콜은 http(s) 뿐이다.
 */

export function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function safeHref(raw: string): string | null {
  const url = raw.trim().replace(/^&lt;|&gt;$/g, "");
  if (/^https?:\/\//i.test(url)) return url;
  return null;
}

export function renderInline(raw: string): string {
  // 1) 인라인 코드는 먼저 떼어 두고 마지막에 되돌린다
  const codeSpans: string[] = [];
  let text = raw.replace(/`([^`]+)`/g, (_m, code: string) => {
    codeSpans.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000C${codeSpans.length - 1}\u0000`;
  });

  text = escapeHtml(text);

  // 2) 링크 [글](url)
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label: string, hrefRaw: string) => {
    // 앞 단계에서 이미 escapeHtml 된 문자열이므로 &amp; 를 되돌린 뒤 검사하고 다시 escape 한다
    const href = safeHref(hrefRaw.replace(/&amp;/g, "&"));
    if (!href) return label;
    return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer nofollow">${label}</a>`;
  });

  // 3) 굵게 → 기울임 (굵게 먼저)
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");

  // 4) 인라인 코드 복원
  text = text.replace(/\u0000C(\d+)\u0000/g, (_m, i: string) => codeSpans[Number(i)] ?? "");
  return text;
}

export function renderMarkdown(md: string): string {
  const src = (md || "").replace(/\r\n?/g, "\n");
  const lines = src.split("\n");
  const out: string[] = [];
  let i = 0;
  let para: string[] = [];

  const flushPara = () => {
    if (para.length === 0) return;
    out.push(`<p>${para.map((l) => renderInline(l)).join("<br />")}</p>`);
    para = [];
  };

  while (i < lines.length) {
    const line = lines[i];

    // 코드 블록
    const fence = line.match(/^```(.*)$/);
    if (fence) {
      flushPara();
      const buf: string[] = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i])) {
        buf.push(lines[i]);
        i += 1;
      }
      i += 1; // 닫는 펜스
      out.push(`<pre><code>${escapeHtml(buf.join("\n"))}</code></pre>`);
      continue;
    }

    if (/^\s*$/.test(line)) {
      flushPara();
      i += 1;
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      flushPara();
      const level = Math.min(4, heading[1].length);
      out.push(`<h${level}>${renderInline(heading[2].trim())}</h${level}>`);
      i += 1;
      continue;
    }

    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      flushPara();
      out.push("<hr />");
      i += 1;
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      flushPara();
      const buf: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      out.push(`<blockquote>${buf.map((l) => renderInline(l)).join("<br />")}</blockquote>`);
      continue;
    }

    if (/^\s*[-*+]\s+/.test(line)) {
      flushPara();
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*[-*+]\s+/, ""))}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    if (/^\s*\d+[.)]\s+/.test(line)) {
      flushPara();
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*\d+[.)]\s+/, ""))}</li>`);
        i += 1;
      }
      out.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    para.push(line);
    i += 1;
  }
  flushPara();
  return out.join("\n");
}

/** 본문에서 순수 텍스트 요약을 뽑는다(제목 태그·링크 문법 제거) */
export function markdownToText(md: string): string {
  return (md || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^#{1,4}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*`>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
