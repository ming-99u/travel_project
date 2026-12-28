import {
  AFFILIATE_BADGE_BODY,
  AFFILIATE_BADGE_TITLE,
  toRenderableAffiliates,
} from "@/lib/affiliate";

/**
 * 공정위 대가성 표기 배지 — 제휴 링크가 1개 이상인 글의 제목 바로 아래에 자동으로 붙는다.
 * 문구는 저장하지 않고 렌더할 때 강제한다(끄는 옵션 없음 · 스펙 §6.2).
 */
export function AffiliateBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <aside
      role="note"
      aria-label="제휴 링크 고지"
      className="mb-6 rounded-lg border px-3 py-2"
      style={{ borderColor: "var(--line)", background: "var(--paper)" }}
    >
      <p className="text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
        <span
          className="mr-1.5 inline-flex items-center rounded-full px-1.5 py-px align-middle text-[11px] font-extrabold text-white"
          style={{ background: "var(--coral)" }}
        >
          제휴
        </span>
        {AFFILIATE_BADGE_TITLE} {AFFILIATE_BADGE_BODY}
      </p>
    </aside>
  );
}

interface SlotProps {
  links: { id: string; partner?: string; label: string; url: string; isActive?: boolean }[];
  title?: string;
  headingLevel?: "h2" | "h3";
}

/**
 * 인라인 제휴 링크 칩 — 일정·숙소 영역 안에 맥락 있게 붙인다 (별도 섹션 없음).
 * 제휴 배지와 공정위 고지 문구를 칩 그룹 바로 위에 항상 함께 표시한다.
 */
export function AffiliateInline({
  links,
  label = "이 일정 예약하기",
  showDisclosure = true,
}: {
  links: SlotProps["links"];
  label?: string;
  /** 그룹 전체 고지를 따로 표시하는 화면에서는 끈다 (고지 자체를 없애는 용도가 아님) */
  showDisclosure?: boolean;
}) {
  const items = toRenderableAffiliates(links);
  if (items.length === 0) return null;
  return (
    <div className="relative z-10 mt-2" aria-label={label}>
      {showDisclosure ? (
      <p className="affiliate-disclosure flex flex-wrap items-center gap-1.5 text-xs leading-relaxed" style={{ color: "var(--muted)" }} role="note">
        <span
          className="inline-flex shrink-0 items-center rounded-full px-1.5 py-px text-[11px] font-extrabold text-white"
          style={{ background: "var(--coral)" }}
        >
          제휴
        </span>
        <span>
          {AFFILIATE_BADGE_TITLE} {AFFILIATE_BADGE_BODY}
        </span>
      </p>
      ) : null}
      <ul className="affiliate-chips affiliate-chip-grid mt-2 grid list-none grid-cols-2 gap-1.5 pl-0">
        {items.map((a) => (
          <li key={a.id} className="min-w-0 max-w-full">
            <a
              href={a.url}
              target={a.target}
              rel={a.rel}
              className="flex min-h-12 w-full max-w-full items-center justify-center gap-1 rounded-xl border border-[var(--line)] bg-white px-2.5 py-2 text-center text-[13px] font-bold leading-snug underline decoration-[var(--coral)] decoration-2 underline-offset-4"
            >
              <span className="min-w-0 break-words">{a.label}</span> <span aria-hidden className="shrink-0">↗</span>
            </a>
            <span className="sr-only">{a.partnerName} · {a.caption}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 제휴 링크 슬롯 — 쿠팡 URL 은 여기서도 걸러지고, rel 은 서버 템플릿이 강제한다 */
export default function AffiliateSlot({ links, title = "이 여행 예약 정보", headingLevel = "h2" }: SlotProps) {
  const items = toRenderableAffiliates(links);
  if (items.length === 0) return null;
  const Heading = headingLevel;
  return (
    <section className="card p-5" aria-label={title}>
      <div className="flex flex-wrap items-center gap-2">
        <Heading className="font-serif text-xl font-extrabold">{title}</Heading>
        <span
          className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-extrabold text-white"
          style={{ background: "var(--coral)" }}
        >
          제휴
        </span>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--muted)" }} role="note">
        {AFFILIATE_BADGE_TITLE} {AFFILIATE_BADGE_BODY}
      </p>
      <ul className="affiliate-chips mt-3 grid list-none gap-2 pl-0 sm:grid-cols-2">
        {items.map((a) => (
          <li key={a.id} className="rounded-xl border border-[var(--line)] p-3">
            <a href={a.url} target={a.target} rel={a.rel} className="inline-flex min-h-11 items-center font-bold underline decoration-[var(--coral)] decoration-2 underline-offset-4">
              <span className="min-w-0 break-words">{a.label}</span> <span aria-hidden className="shrink-0">↗</span>
            </a>
            <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
              {a.partnerName} · {a.caption}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
