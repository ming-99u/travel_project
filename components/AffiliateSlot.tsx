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
      className="mb-6 rounded-xl border-2 px-4 py-3"
      style={{ borderColor: "var(--coral)", background: "#fff7f5" }}
    >
      <p className="text-[18px] font-bold leading-snug" style={{ color: "var(--coral)" }}>
        {AFFILIATE_BADGE_TITLE}
      </p>
      <p className="text-[18px] font-bold leading-snug" style={{ color: "var(--coral)" }}>
        {AFFILIATE_BADGE_BODY}
      </p>
    </aside>
  );
}

interface SlotProps {
  links: { id: string; partner?: string; label: string; url: string; isActive?: boolean }[];
  title?: string;
  headingLevel?: "h2" | "h3";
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
      <p className="mt-1.5 text-[13px] font-bold leading-snug" style={{ color: "var(--coral)" }} role="note">
        {AFFILIATE_BADGE_TITLE} {AFFILIATE_BADGE_BODY}
      </p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {items.map((a) => (
          <li key={a.id} className="rounded-xl border border-[var(--line)] p-3">
            <a href={a.url} target={a.target} rel={a.rel} className="font-bold underline decoration-[var(--coral)] decoration-2 underline-offset-4">
              {a.label} <span aria-hidden>↗</span>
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
