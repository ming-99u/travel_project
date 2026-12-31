/**
 * 오프라인·인쇄용 일정 내보내기 (UX 7차)
 * 입력은 buildShareView 결과만 받는다 — 예약번호·개인 메모·지출 내역은
 * 공유 뷰 단계에서 이미 빠져 있어 파일에도 들어가지 않는다.
 * 전부 브라우저에서 만들어 내려받는다 (서버 전송·저장 없음).
 */
import type { ShareView } from "@/lib/share";
import { addDays, longDate } from "@/lib/format";

const BOOKING_STATUS = ["미확인", "진행 중", "완료"];

export function exportFileName(view: ShareView, ext: string): string {
  const base = (view.title || "여행 일정").replace(/[\\/:*?"<>|]/g, " ").trim().replace(/\s+/g, "-").slice(0, 40) || "여행-일정";
  return `${base}-일정.${ext}`;
}

function periodLine(view: ShareView): string {
  return `${longDate(view.startDate)} ~ ${longDate(view.endDate)} · ${view.nights}박 ${view.daysCount}일 · ${view.travelers}인`;
}

export function buildItineraryText(view: ShareView): string {
  const lines: string[] = [view.title, periodLine(view)];
  if (view.tagline) lines.push(view.tagline);
  if (view.note) lines.push(`※ ${view.note}`);
  lines.push("", "예약번호·개인 메모는 들어 있지 않아요. 트래블모아에서 만든 오프라인 일정이에요.");
  if (view.stays.length) {
    lines.push("", "[숙소]");
    view.stays.forEach((s) => lines.push(`- ${s.name}${s.period ? ` · ${s.period}` : ""}${s.nights ? ` · ${s.nights}박` : ""}${s.area ? ` · ${s.area}` : ""}`));
  }
  if (view.bookings.length) {
    lines.push("", "[예약]");
    view.bookings.forEach((b) => lines.push(`- ${b.name}${b.dateLabel ? ` · ${b.dateLabel}` : ""} · ${BOOKING_STATUS[b.status] ?? ""}`));
  }
  for (const d of view.days) {
    lines.push("", `[${d.no}일차] ${longDate(d.date)}${d.title ? ` — ${d.title}` : ""}`);
    if (d.summary) lines.push(d.summary);
    const meta = [d.route && `동선 ${d.route}`, d.stay && `숙소 ${d.stay}`, d.food && `먹거리 ${d.food}`].filter(Boolean);
    if (meta.length) lines.push(meta.join(" · "));
    if (d.items.length === 0) lines.push("- 아직 일정이 없어요");
    d.items.forEach((it) => {
      const place = it.placeName && it.placeName !== it.text ? ` (${it.placeName})` : "";
      lines.push(`- ${it.time ? `${it.time} ` : ""}${it.text}${place}${it.address ? ` · ${it.address}` : ""}`);
      if (it.publicNote) lines.push(`  ${it.publicNote}`);
    });
    d.tips.forEach((t) => lines.push(`- 팁: ${t.title}${t.text ? ` — ${t.text}` : ""}`));
  }
  if (view.checklist.length) {
    lines.push("", "[준비 체크리스트]");
    view.checklist.forEach((g) => {
      lines.push(g.group);
      g.items.forEach((i) => lines.push(`- ${i}`));
    });
  }
  return lines.join("\n") + "\n";
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** 인쇄용 단일 HTML — 열어 인쇄하거나 PDF로 저장한다. 외부 자원 없음(오프라인). */
export function buildItineraryHtml(view: ShareView): string {
  const days = view.days
    .map((d) => {
      const items = d.items.length
        ? `<ol>${d.items
            .map(
              (it) =>
                `<li><span class="time">${esc(it.time || "·")}</span><span>${esc(it.text)}${it.placeName && it.placeName !== it.text ? ` <small>(${esc(it.placeName)})</small>` : ""}${it.address ? `<small class="addr">${esc(it.address)}</small>` : ""}${it.publicNote ? `<small class="addr">${esc(it.publicNote)}</small>` : ""}</span></li>`,
            )
            .join("")}</ol>`
        : `<p class="empty">아직 일정이 없어요</p>`;
      const meta = [d.route && `동선 ${d.route}`, d.stay && `숙소 ${d.stay}`, d.food && `먹거리 ${d.food}`].filter(Boolean).join(" · ");
      return `<section class="day"><h2><span class="no">${d.no}</span>${d.no}일차 · ${esc(longDate(d.date))}${d.title ? ` — ${esc(d.title)}` : ""}</h2>${d.summary ? `<p>${esc(d.summary)}</p>` : ""}${meta ? `<p class="meta">${esc(meta)}</p>` : ""}${items}${d.tips.map((t) => `<p class="tip">팁: ${esc(t.title)}${t.text ? ` — ${esc(t.text)}` : ""}</p>`).join("")}</section>`;
    })
    .join("\n");
  const stays = view.stays.length
    ? `<section><h2>숙소</h2><ul>${view.stays.map((s) => `<li>${esc(s.name)}${s.period ? ` · ${esc(s.period)}` : ""}${s.nights ? ` · ${s.nights}박` : ""}${s.area ? ` · ${esc(s.area)}` : ""}</li>`).join("")}</ul></section>`
    : "";
  const bookings = view.bookings.length
    ? `<section><h2>예약</h2><ul>${view.bookings.map((b) => `<li>${esc(b.name)}${b.dateLabel ? ` · ${esc(b.dateLabel)}` : ""} · ${BOOKING_STATUS[b.status] ?? ""}</li>`).join("")}</ul></section>`
    : "";
  const checks = view.checklist.length
    ? `<section><h2>준비 체크리스트</h2>${view.checklist.map((g) => `<h3>${esc(g.group)}</h3><ul>${g.items.map((i) => `<li>☐ ${esc(i)}</li>`).join("")}</ul>`).join("")}</section>`
    : "";
  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(view.title)} 일정</title>
<style>
body{font-family:"Pretendard",-apple-system,"Malgun Gothic",sans-serif;color:#14181f;background:#fff;margin:0;padding:24px;line-height:1.65}
main{max-width:760px;margin:0 auto}h1{font-size:28px;letter-spacing:-.02em;margin:0 0 4px}
.sub{color:#5b6472;font-size:14px}.note{font-size:13px;color:#5b6472;border:1px solid #e3e6ea;border-radius:12px;padding:10px 14px}
section{margin-top:28px}h2{font-size:19px;letter-spacing:-.02em;border-bottom:2px solid #1648c9;padding-bottom:6px}
.day h2{display:flex;align-items:center;gap:10px}.no{display:inline-flex;width:28px;height:28px;border-radius:50%;background:#1648c9;color:#fff;align-items:center;justify-content:center;font-size:14px;flex:none}
ol{list-style:none;padding:0 0 0 14px;margin:10px 0;border-left:2px solid #d7e0f5}
ol li{display:flex;gap:12px;padding:5px 0}.time{font-variant-numeric:tabular-nums;font-weight:700;min-width:52px;color:#1648c9}
small{display:block;color:#5b6472}.meta,.tip,.empty{color:#5b6472;font-size:14px}ul{padding-left:20px}
@media print{body{padding:0}section{break-inside:avoid}.noprint{display:none}}
</style></head><body><main>
<h1>${esc(view.title)}</h1><p class="sub">${esc(periodLine(view))}${view.tagline ? `<br>${esc(view.tagline)}` : ""}</p>
<p class="note">예약번호·개인 메모는 들어 있지 않아요. 인터넷이 없어도 이 파일만으로 일정을 볼 수 있어요.<span class="noprint"> 인쇄하려면 브라우저 인쇄(Ctrl/⌘+P)를 눌러 주세요.</span></p>
${stays}${bookings}${days}${checks}
</main></body></html>
`;
}

function icsEsc(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

function icsDate(iso: string): string {
  return iso.replaceAll("-", "");
}

/** 캘린더(.ics) — 일차는 종일, 시간 있는 일정은 현지 시각 그대로(떠 있는 시각). */
export function buildItineraryIcs(view: ShareView, stamp = new Date()): string {
  const dtstamp = stamp.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const events: string[] = [];
  const push = (uid: string, start: string, end: string, summary: string, desc = "", allDay = false) => {
    events.push(
      ["BEGIN:VEVENT", `UID:${uid}@travel.mmiinngg.com`, `DTSTAMP:${dtstamp}`,
        allDay ? `DTSTART;VALUE=DATE:${start}` : `DTSTART:${start}`,
        allDay ? `DTEND;VALUE=DATE:${end}` : `DTEND:${end}`,
        `SUMMARY:${icsEsc(summary)}`, ...(desc ? [`DESCRIPTION:${icsEsc(desc)}`] : []), "END:VEVENT"].join("\r\n"),
    );
  };
  for (const d of view.days) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) continue;
    push(`day-${d.no}-${icsDate(d.date)}`, icsDate(d.date), icsDate(addDays(d.date, 1)), `${view.title} ${d.no}일차${d.title ? ` — ${d.title}` : ""}`, [d.summary, d.route, d.stay].filter(Boolean).join(" · "), true);
    d.items.forEach((it, i) => {
      const m = /^(\d{1,2}):(\d{2})$/.exec((it.time || "").trim());
      if (!m) return;
      const hh = m[1].padStart(2, "0");
      const endMin = Number(m[1]) * 60 + Number(m[2]) + 60;
      const end = `${String(Math.floor(endMin / 60) % 24).padStart(2, "0")}${String(endMin % 60).padStart(2, "0")}00`;
      push(`item-${d.no}-${i}-${icsDate(d.date)}`, `${icsDate(d.date)}T${hh}${m[2]}00`, `${icsDate(d.date)}T${end}`, it.text || it.placeName, [it.placeName, it.address, it.publicNote].filter(Boolean).join(" · "));
    });
  }
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//travelmoa//itinerary//KO", `X-WR-CALNAME:${icsEsc(view.title)}`, ...events, "END:VCALENDAR", ""].join("\r\n");
}
