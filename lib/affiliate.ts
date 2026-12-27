/**
 * 제휴 링크 규칙 (스펙 §6)
 * - 쿠팡은 승인 채널 밖 게재 불가 → 링크 자체를 거부한다 (DB CHECK (partner <> 'coupang') + 코드 가드)
 * - 렌더는 서버 템플릿이 속성을 강제한다: target=_blank rel="sponsored nofollow noopener noreferrer"
 * - 제휴 링크가 1개 이상이면 공정위 대가성 배지가 자동으로 붙는다 (끄는 옵션 없음)
 */

export const AFFILIATE_REL = "sponsored nofollow noopener noreferrer";

/**
 * 세시간전 공정위 문구 가이드 권장 문구 (help.3hoursahead.com 공정위 문구 가이드).
 * 위치: 제목 바로 아래 최상단 + 링크 그룹 바로 위. 작게 보이되 배경·배지로 본문과 구분한다.
 */
export const AFFILIATE_BADGE_TITLE = "세시간전 크리에이터 활동을 통해 수익이 발생하는 링크가 포함되어 있습니다.";
export const AFFILIATE_BADGE_BODY = "해당 링크를 통해 상품을 구매할 경우 수수료가 지급됩니다.";
export const AFFILIATE_LINK_CAPTION = "제휴 링크 · 예약 시 수수료를 제공받습니다";

/** 파트너 표시 이름과 수수료율 참고 (2026-12-22 세시간전 화면 기준) */
export const PARTNERS: Record<string, { name: string; rate: string }> = {
  agoda: { name: "아고다", rate: "4%" },
  myrealtrip: { name: "마이리얼트립", rate: "최대 7%" },
  klook: { name: "클룩", rate: "5%" },
  tiqets: { name: "Tiqets", rate: "최대 7%" },
  usimsa: { name: "유심사", rate: "최대 10%" },
  wagg: { name: "와그", rate: "최대 7%" },
  tripcom: { name: "트립닷컴", rate: "5%" },
  jjimcar: { name: "찜카", rate: "6%" },
  yeogi: { name: "여기어때", rate: "6%" },
  kayak: { name: "카약", rate: "" },
};

export const COUPANG_BLOCK_MESSAGE =
  "쿠팡 링크는 승인 채널 밖에서는 실적이 잡히지 않아 이 사이트에서는 등록할 수 없어요.";

const COUPANG_HOST = /(^|\.)coupang\.(com|kr)$/i;

export interface AffiliateGuardResult {
  ok: boolean;
  partner: string | null;
  reason?: string;
}

/** URL 호스트로 파트너를 추정한다 (쿠팡이면 거부) */
export function guardAffiliateUrl(rawUrl: string): AffiliateGuardResult {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return { ok: false, partner: null, reason: "주소 형식이 올바르지 않아요." };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, partner: null, reason: "http(s) 주소만 넣을 수 있어요." };
  }
  const host = url.hostname.toLowerCase();
  if (COUPANG_HOST.test(host) || host.includes("coupang")) {
    return { ok: false, partner: "coupang", reason: COUPANG_BLOCK_MESSAGE };
  }
  const partner = guessPartner(host);
  return { ok: true, partner };
}

export function guessPartner(host: string): string | null {
  const h = host.toLowerCase();
  if (h.includes("agoda")) return "agoda";
  if (h.includes("myrealtrip")) return "myrealtrip";
  if (h.includes("klook")) return "klook";
  if (h.includes("tiqets")) return "tiqets";
  if (h.includes("usimsa")) return "usimsa";
  if (h.includes("wagg") || h.includes("waug")) return "wagg";
  if (h.includes("trip.com")) return "tripcom";
  if (h.includes("jjimcar") || h.includes("찜카")) return "jjimcar";
  if (h.includes("yeogi") || h.includes("goodchoice")) return "yeogi";
  return null;
}

export function isCoupangUrl(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl.trim()).hostname.toLowerCase();
    return COUPANG_HOST.test(host) || host.includes("coupang");
  } catch {
    return false;
  }
}

export interface RenderableAffiliate {
  id: string;
  partner: string;
  partnerName: string;
  label: string;
  url: string;
  rel: string;
  target: "_blank";
  caption: string;
}

/** 화면·공개 DTO 에 넣을 수 있는 제휴 링크만 남긴다 (쿠팡·비활성·잘못된 주소 제거) */
export function toRenderableAffiliates(
  links: { id: string; partner?: string; label: string; url: string; isActive?: boolean }[],
): RenderableAffiliate[] {
  const out: RenderableAffiliate[] = [];
  for (const l of links) {
    if (l.isActive === false) continue;
    if (isCoupangUrl(l.url) || l.partner === "coupang") continue;
    const partner = l.partner || guessPartner(safeHost(l.url)) || "partner";
    if (partner === "coupang") continue;
    out.push({
      id: l.id,
      partner,
      partnerName: PARTNERS[partner]?.name ?? (partner === "partner" ? "제휴 파트너" : partner),
      label: l.label,
      url: l.url,
      rel: AFFILIATE_REL,
      target: "_blank",
      caption: AFFILIATE_LINK_CAPTION,
    });
  }
  return out;
}

function safeHost(raw: string): string {
  try {
    return new URL(raw).hostname;
  } catch {
    return "";
  }
}

/** 제휴 링크 유무 ⇔ 배지 표시 불변식 (발행 파이프라인 검증용) */
export function hasAffiliateInvariant(linkCount: number, badgeShown: boolean): boolean {
  return (linkCount > 0) === badgeShown;
}
