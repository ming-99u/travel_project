/**
 * 민감정보 스캔·마스킹 (스펙 §4.5)
 * - 항공 PNR·예약번호·확인번호 형태, 이메일, 휴대전화, 카드번호, 여권번호, 주민번호 형태
 * - 공개 스냅샷·인포그래픽·임포터 정화에서 같은 규칙을 쓴다.
 */

export type SensitiveKind =
  | "email"
  | "phone"
  | "pnr"
  | "booking-ref"
  | "card"
  | "passport"
  | "resident-id";

export interface SensitiveFinding {
  kind: SensitiveKind;
  /** 화면에 보여 줄 때 원문을 그대로 노출하지 않는다 */
  masked: string;
  index: number;
  length: number;
}

export interface ScanRule {
  kind: SensitiveKind;
  label: string;
  pattern: RegExp;
  mask: (raw: string) => string;
  /** 규칙이 잡은 문자열을 실제로 민감정보로 볼지 판단 (코드·설정의 대문자 식별자 제외용) */
  accept?: (raw: string) => boolean;
}

/**
 * PNR 은 "영문+숫자가 섞인 6자리"를 잡는다. 일반 영단어(예: MELBOURNE, SYDNEY)나
 * "FEB2027" 같은 표기는 잡지 않도록 대문자 6자 규칙을 쓰고, 소문자 문장은 통과시킨다.
 */
export const SCAN_RULES: ScanRule[] = [
  {
    kind: "email",
    label: "이메일",
    pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    mask: () => "•••",
  },
  {
    kind: "resident-id",
    label: "주민번호 형태",
    pattern: /\b\d{6}[- ]?[1-4]\d{6}\b/g,
    mask: () => "•••",
  },
  {
    kind: "card",
    label: "카드번호",
    pattern: /\b(?:\d[ -]?){13,19}\b/g,
    mask: () => "•••",
  },
  {
    kind: "passport",
    label: "여권번호 형태",
    pattern: /\b[A-Z]\d{8}\b/g,
    mask: () => "•••",
  },
  {
    kind: "phone",
    label: "전화번호",
    pattern: /(?:\+?\d{1,3}[- .]?)?(?:0\d{1,2}[- .]?\d{3,4}[- .]?\d{4}|\b\d{3}[- .]\d{3,4}[- .]\d{4}\b)/g,
    mask: () => "•••",
  },
  {
    kind: "booking-ref",
    label: "예약번호 형태",
    // "예약번호 #123456" 같은 앞말이 있거나, 따옴표·글자에 붙지 않은 단독 #123456 (CSS 색상 "#111111" 은 제외)
    pattern: /(?:예약\s?번호|확인\s?번호|예약\s?확인|Booking|Reference|Ref|No\.?)\s*[:#]?\s*#?\d{4,8}\b|(?<!["\w])#\d{5,7}\b(?!["\w])/g,
    mask: () => "•••",
  },
  {
    kind: "pnr",
    label: "항공 PNR 형태",
    // 영문 대문자·숫자로 된 6자리 토큰. 실제 PNR 처럼 영문 2·숫자 2 이상이 섞인 것만 잡는다
    // ("SAMPLE", "README", "ES2022" 같은 단어·연도 식별자는 accept 에서 뺀다)
    pattern: /\b[A-Z0-9]{6}\b/g,
    mask: () => "•••",
    accept: (raw) => {
      const digits = (raw.match(/\d/g) ?? []).length;
      const letters = (raw.match(/[A-Z]/g) ?? []).length;
      if (digits < 2 || letters < 2) return false;
      if (/^[A-Z]{1,3}(19|20)\d{2}$/.test(raw)) return false;
      return true;
    },
  },
];

/** 글에서 민감정보로 의심되는 부분을 찾는다 (원문은 반환하지 않는다) */
export function scanSensitive(text: string): SensitiveFinding[] {
  if (!text) return [];
  const found: SensitiveFinding[] = [];
  for (const rule of SCAN_RULES) {
    const re = new RegExp(rule.pattern.source, rule.pattern.flags.includes("g") ? rule.pattern.flags : rule.pattern.flags + "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const raw = m[0];
      if (rule.accept && !rule.accept(raw)) continue;
      // 이메일 안의 숫자열이 카드번호로 중복 검출되지 않게 겹치는 구간은 건너뛴다
      const overlap = found.some((f) => m!.index < f.index + f.length && f.index < m!.index + raw.length);
      if (!overlap) {
        found.push({ kind: rule.kind, masked: rule.mask(raw), index: m.index, length: raw.length });
      }
      if (raw.length === 0) re.lastIndex++;
    }
  }
  return found.sort((a, b) => a.index - b.index);
}

/** 민감정보를 `•••` 로 바꾼 글과 바꾼 건수를 돌려준다 */
export function redactSensitive(text: string): { text: string; redacted: number; kinds: SensitiveKind[] } {
  const findings = scanSensitive(text);
  if (findings.length === 0) return { text, redacted: 0, kinds: [] };
  let out = "";
  let cursor = 0;
  for (const f of findings) {
    out += text.slice(cursor, f.index) + f.masked;
    cursor = f.index + f.length;
  }
  out += text.slice(cursor);
  return { text: out, redacted: findings.length, kinds: [...new Set(findings.map((f) => f.kind))] };
}

/** 공개 DTO 처럼 중첩 객체 전체를 훑어 민감정보가 있으면 마스킹한 사본을 만든다 */
export function redactDeep<T>(value: T): { value: T; redacted: number } {
  let count = 0;
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") {
      const r = redactSensitive(v);
      count += r.redacted;
      return r.text;
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") {
      const o: Record<string, unknown> = {};
      for (const [k, vv] of Object.entries(v as Record<string, unknown>)) o[k] = walk(vv);
      return o;
    }
    return v;
  };
  const value2 = walk(value) as T;
  return { value: value2, redacted: count };
}

/** 스캔 결과를 사람이 읽는 문장으로 */
export function scanSummary(text: string): { ok: boolean; message: string } {
  const findings = scanSensitive(text);
  if (findings.length === 0) return { ok: true, message: "민감정보 의심 0건" };
  const labels = [...new Set(findings.map((f) => SCAN_RULES.find((r) => r.kind === f.kind)?.label ?? f.kind))];
  return { ok: false, message: `민감정보 의심 ${findings.length}건 (${labels.join(", ")})` };
}
