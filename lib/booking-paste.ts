/**
 * 예약 메일 붙여넣기 파싱 (UX 7차) — 브라우저 안에서만 읽는 순수 함수.
 * 원문은 어디에도 저장·전송하지 않는다. 호출 쪽은 추가 후 입력칸을 비운다.
 * 뽑는 것: 예약 이름 후보, 날짜 한 줄, 확인번호(민감정보 칸으로만).
 * 이메일·전화번호는 이름 후보에서 제거하고 결과에 담지 않는다.
 */

export interface ParsedBooking {
  name: string;
  dateLabel: string;
  confirmationNo: string;
  kind: "flight" | "stay" | "tour" | "etc";
  /** 찾은 항목 이름들 — 미리보기 안내용 */
  found: string[];
}

const MAX_LEN = 20000;

function cleanLine(s: string): string {
  return s
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, " ")
    .replace(/01[016789][-\s]?\d{3,4}[-\s]?\d{4}/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findDate(text: string): string {
  // 라벨 뒤 날짜를 먼저 (체크인·출발·이용일·탑승일)
  const labeled = /(?:체크인|출발|이용일|탑승일|예약일|check[-\s]?in|departure)[^\d\n]{0,12}(\d{4})[-./년]\s*(\d{1,2})[-./월]\s*(\d{1,2})/i.exec(text);
  const any = /(\d{4})[-./년]\s*(\d{1,2})[-./월]\s*(\d{1,2})/.exec(text);
  const m = labeled ?? any;
  if (m) return `${m[1]}.${m[2].padStart(2, "0")}.${m[3].padStart(2, "0")}`;
  const md = /(\d{1,2})월\s*(\d{1,2})일/.exec(text);
  if (md) return `${md[1]}/${md[2]}`;
  return "";
}

function findConfirmation(text: string): string {
  const m =
    /(?:예약\s*번호|확인\s*번호|예약\s*코드|confirmation(?:\s*(?:no|number|code))?|booking\s*(?:ref(?:erence)?|no|number|code)|pnr|reservation\s*(?:no|number|code))\s*[:#]?\s*([A-Za-z0-9][A-Za-z0-9-]{3,19})/i.exec(text);
  return m ? m[1].toUpperCase() : "";
}

function guessKind(text: string): ParsedBooking["kind"] {
  if (/항공|비행|탑승|flight|airline|e-?ticket/i.test(text)) return "flight";
  if (/호텔|숙소|체크인|체크아웃|hotel|stay|check[-\s]?in/i.test(text)) return "stay";
  if (/투어|티켓|입장|tour|ticket|activity/i.test(text)) return "tour";
  return "etc";
}

const KIND_LABEL: Record<ParsedBooking["kind"], string> = { flight: "항공 예약", stay: "숙소 예약", tour: "투어·티켓 예약", etc: "예약" };

export function parseBookingPaste(raw: string): ParsedBooking {
  const text = (raw ?? "").slice(0, MAX_LEN);
  const confirmationNo = findConfirmation(text);
  const dateLabel = findDate(text);
  const kind = guessKind(text);
  const flightNo = /\b([A-Z]{2})\s?(\d{3,4})\b/.exec(text);

  // 이름 후보: 라벨 줄 → 첫 의미 있는 줄 → 종류 기본 이름
  let name = "";
  const labeled = /(?:상품명|호텔명|숙소명|예약\s*상품|항공편|property|hotel)\s*[:：]\s*(.+)/i.exec(text);
  if (labeled) name = cleanLine(labeled[1]);
  if (!name) {
    for (const line of text.split(/\r?\n/)) {
      const c = cleanLine(line.replace(/^(?:제목|subject)\s*[:：]\s*/i, ""));
      if (c.length < 4 || c.length > 80) continue;
      if (/예약\s*번호|확인\s*번호|confirmation|수신|발신|안녕하세요|감사합니다|고객님/i.test(c)) continue;
      name = c;
      break;
    }
  }
  name = name.replace(/[\[【].*?(?:예약|확인).*?[\]】]/g, "").trim().slice(0, 60);
  if (kind === "flight" && flightNo && !name.includes(flightNo[0].replace(/\s/g, ""))) {
    name = name ? `${name} ${flightNo[1]}${flightNo[2]}`.slice(0, 60) : `${flightNo[1]}${flightNo[2]} 항공편`;
  }
  if (!name) name = KIND_LABEL[kind];

  const found: string[] = [];
  if (name !== KIND_LABEL[kind]) found.push("이름");
  if (dateLabel) found.push("날짜");
  if (confirmationNo) found.push("확인번호");
  return { name, dateLabel, confirmationNo, kind, found };
}
