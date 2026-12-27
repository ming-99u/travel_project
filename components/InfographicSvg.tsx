import type { ReactElement } from "react";
import type { InfographicModel } from "@/lib/infographic/model";
import { TEMPLATES, type TemplateTokens } from "@/lib/infographic/templates";
import { GEO_LABELS, fitProjection, inRect, landPathStrings, type Projection, type Rect } from "@/lib/infographic/geo";

/**
 * 동선지도 인포그래픽 SVG (스펙 §5.4.3 6분할 레이아웃)
 *  1) Header  2) Left segment cards  3) Right vector map  4) Flight cards
 *  5) Party gantt bar  6) Footer
 * 세로형(portrait) 프리셋은 모바일 공유용으로 지도 먼저, 도시 목록·항공 카드가 아래로 쌓인다.
 * 서버 컴포넌트에서도, 브라우저 미리보기·PNG 내보내기에서도 같은 컴포넌트를 쓴다.
 * (PNG 변환 때 폰트를 못 찾지 않도록 시스템 한글 폰트 스택만 사용한다)
 */

const FONT_SERIF = "'Noto Serif KR','Noto Serif CJK KR','Nanum Myeongjo',Georgia,'Times New Roman',serif";
const FONT_SANS = "'Pretendard','Noto Sans KR','Noto Sans CJK KR','Apple SD Gothic Neo','Malgun Gothic',Arial,sans-serif";

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function textWidth(text: string, size: number): number {
  let w = 0;
  for (const ch of text) {
    if (/[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]/.test(ch)) w += 1.0 * size;
    else if (ch === " ") w += 0.32 * size;
    else if (/[0-9]/.test(ch)) w += 0.58 * size;
    else if (/[A-Z]/.test(ch)) w += 0.66 * size;
    else if (/[a-z]/.test(ch)) w += 0.54 * size;
    else if (".,:;~()·/:'-".includes(ch)) w += 0.34 * size;
    else if ("→←".includes(ch)) w += 0.85 * size;
    else w += 0.62 * size;
  }
  return w;
}

function fitSize(text: string, maxW: number, base: number, min: number): number {
  const w = textWidth(text, base);
  if (w <= maxW) return base;
  return Math.max(min, Math.floor((base * maxW) / w));
}

function inflate(b: Box, by: number): Box {
  return { x: b.x - by, y: b.y - by, w: b.w + by * 2, h: b.h + by * 2 };
}

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function inside(b: Box, outer: Box, pad: number): boolean {
  return b.x >= outer.x + pad && b.y >= outer.y + pad && b.x + b.w <= outer.x + outer.w - pad && b.y + b.h <= outer.y + outer.h - pad;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

interface Placed {
  box: Box;
  element: ReactElement;
  priority: number;
}

interface PinState {
  no: number;
  segIndex: number;
  tx: number; // 실제 좌표 (투영)
  ty: number;
  x: number; // 화면에 찍히는 핀 위치(겹치면 살짝 흩어 놓음)
  y: number;
  color: string;
  title: string;
  sub: string;
}

export interface InfographicSvgProps {
  model: InfographicModel;
  /** 같은 페이지에 여러 개를 그릴 때 clipPath id 가 겹치지 않게 한다 */
  idPrefix?: string;
  /** PNG 저장 버튼이 document.getElementById 로 찾을 때 쓰는 svg id */
  svgId?: string;
  className?: string;
  style?: React.CSSProperties;
  /** 화면 낭독기용 대체 제목 (없으면 모델 제목) */
  ariaLabel?: string;
}

export default function InfographicSvg({ model, idPrefix = "ig", svgId, className, style, ariaLabel }: InfographicSvgProps) {
  const tpl: TemplateTokens = TEMPLATES[model.template] ?? TEMPLATES["ivory-editorial"];
  const W = model.width;
  const H = model.height;
  const compact = model.compact;
  const portrait = model.preset === "portrait";
  const PAD = compact ? 42 : portrait ? 40 : 48;

  const showFlights = !compact && model.showFlightCards && model.flights.length > 0;
  const showParty = !compact && model.showPartyBar && model.parties.length > 0;
  const flightH = showFlights ? (portrait ? 208 : 224) : 0;
  const partyH = showParty ? 84 : 0;
  const gapMainFlight = showFlights ? 20 : 0;
  const gapFlightParty = showParty ? 14 : 0;

  // ── 1) Header ────────────────────────────────────────────────
  const titleSize = fitSize(model.title, W - PAD * 2, compact ? 50 : portrait ? 54 : 62, 30);
  const subSize = fitSize(model.subtitle, W - PAD * 2, compact ? 23 : portrait ? 24 : 27, 15);
  const titleY = compact ? 76 : portrait ? 84 : 94;
  const subY = compact ? 120 : portrait ? 130 : 146;
  const mainTop = compact ? 152 : portrait ? 162 : 176;

  // ── 세로 배치 (아래에서 위로) ─────────────────────────────────
  let cursor = H - 46;
  let partyTop = 0;
  if (showParty) {
    partyTop = cursor - partyH;
    cursor = partyTop - gapFlightParty;
  }
  let flightsTop = 0;
  if (showFlights) {
    flightsTop = cursor - flightH;
    cursor = flightsTop - gapMainFlight;
  }
  const mainBottom = cursor;
  const mainH = mainBottom - mainTop;

  const leftW = compact ? 640 : 716;
  // 세로형: 지도(위, 전체 너비) → 도시 목록(아래, 전체 너비) 순서로 쌓는다 (모바일에서 지도 먼저)
  const portraitMapH = Math.round(mainH * 0.44);
  const leftRect: Rect = portrait
    ? { x: PAD, y: mainTop + portraitMapH + 20, w: W - PAD * 2, h: mainH - portraitMapH - 20 }
    : { x: PAD, y: mainTop, w: leftW, h: mainH };
  const mapRect: Rect = portrait
    ? { x: PAD, y: mainTop, w: W - PAD * 2, h: portraitMapH }
    : { x: PAD + leftW + 22, y: mainTop, w: W - PAD * 2 - leftW - 22, h: mainH };

  const idMapClip = `${idPrefix}-mapclip`;
  const idPanelClip = `${idPrefix}-panelclip`;

  // ── 2) Left segment cards ────────────────────────────────────
  const segs = model.segments;
  const nSeg = Math.max(1, segs.length);
  const innerPad = 14;
  const rowH = (leftRect.h - innerPad * 2) / nSeg;
  const cardNodes: React.ReactNode[] = [];
  const thumbDefs: ReactElement[] = [];

  segs.forEach((s, i) => {
    const rowTop = leftRect.y + innerPad + i * rowH;
    const cy = rowTop + rowH / 2;
    const x0 = leftRect.x + 26;
    const x1 = leftRect.x + leftRect.w - 24;
    const color = tpl.monochrome ? tpl.accent : s.color;
    const circleR = clamp(rowH * 0.14, 18, 28);
    const cx = x0 + circleR;
    const titleX = cx + circleR + 20;
    const titleBase = clamp(rowH * 0.19, 22, 38);
    const subSize0 = clamp(rowH * 0.105, 15, 21);
    const rightW = compact ? 190 : 226;
    const rightX = x1;

    // 썸네일(벡터 일러스트) — 외부 이미지를 쓰지 않아 PNG 내보내기가 막히지 않는다
    const thumbH = rowH * 0.56;
    const thumbW = (thumbH * 4) / 3;
    const thumbX = x1 - rightW - thumbW - 8;
    const thumbY = cy - thumbH / 2;
    const hasThumb = s.kind === "stay" && model.showPhotos;

    const titleMaxW = (hasThumb ? thumbX - titleX - 14 : rightX - rightW - titleX - 14);
    const titleSizeRow = fitSize(s.title, titleMaxW, titleBase, 16);

    // 구분선
    if (i > 0) {
      cardNodes.push(
        <line key={`div-${i}`} x1={leftRect.x + 22} x2={leftRect.x + leftRect.w - 22} y1={rowTop} y2={rowTop} stroke={tpl.divider} strokeWidth={2} />,
      );
    }

    // 번호 원
    cardNodes.push(<circle key={`c-${i}`} cx={cx} cy={cy} r={circleR} fill={color} />);
    if (s.kind === "return") {
      cardNodes.push(
        <path
          key={`plane-${i}`}
          d="M0 -12 L2.6 -3.2 L12 1 L12 3.6 L2.6 1.4 L1.6 8.4 L5.2 10.8 L5.2 13 L0 11.4 L-5.2 13 L-5.2 10.8 L-1.6 8.4 L-2.6 1.4 L-12 3.6 L-12 1 L-2.6 -3.2 Z"
          transform={`translate(${cx} ${cy}) scale(${(circleR / 26) * 0.92})`}
          fill={tpl.pinText}
        />,
      );
    } else {
      cardNodes.push(
        <text key={`n-${i}`} x={cx} y={cy + circleR * 0.36} textAnchor="middle" fontFamily={FONT_SANS} fontSize={circleR * 1.02} fontWeight={800} fill={tpl.pinText}>
          {s.no}
        </text>,
      );
    }

    if (s.kind === "return") {
      const lastFlight = model.flights[model.flights.length - 1];
      const line1 = lastFlight ? `${lastFlight.flightNo} ${lastFlight.dep}`.trim() : "귀국 항공편";
      const line2 = lastFlight ? `→ ${lastFlight.arr}` : "";
      const maxW = x1 - rightW - titleX - 10;
      const f1 = fitSize(line1, maxW, subSize0 + 3, 13);
      const f2 = fitSize(line2, maxW, subSize0 + 3, 13);
      cardNodes.push(
        <text key={`rt-${i}`} x={titleX} y={cy - 4} fontFamily={FONT_SERIF} fontSize={titleSizeRow} fontWeight={800} fill={tpl.title}>
          {s.title}
        </text>,
        <text key={`r1-${i}`} x={titleX} y={cy + 4 + f1} fontFamily={FONT_SANS} fontSize={f1} fill={tpl.text}>
          {line1}
        </text>,
        line2 ? (
          <text key={`r2-${i}`} x={titleX} y={cy + 12 + f1 + f2} fontFamily={FONT_SANS} fontSize={f2} fill={tpl.muted}>
            {line2}
          </text>
        ) : null,
        <text key={`rp-${i}`} x={rightX} y={cy + 8} textAnchor="end" fontFamily={FONT_SERIF} fontSize={clamp(rowH * 0.15, 18, 30)} fontWeight={800} fill={color}>
          귀국
        </text>,
      );
      return;
    }

    // 제목 + 일차
    cardNodes.push(
      <text key={`t-${i}`} x={titleX} y={cy - 2} fontFamily={FONT_SERIF} fontSize={titleSizeRow} fontWeight={800} fill={tpl.title}>
        {s.title}
      </text>,
      <text key={`d-${i}`} x={titleX} y={cy + rowH * 0.2} fontFamily={FONT_SANS} fontSize={subSize0} fill={tpl.muted}>
        {s.daysLabel}
      </text>,
    );

    // 썸네일
    if (hasThumb) {
      const clipId = `${idPrefix}-thumb-${i}`;
      thumbDefs.push(
        <clipPath key={clipId} id={clipId}>
          <rect x={thumbX} y={thumbY} width={thumbW} height={thumbH} rx={10} />
        </clipPath>,
      );
      const hillY = thumbY + thumbH;
      cardNodes.push(
        <g key={`th-${i}`} clipPath={`url(#${clipId})`}>
          <rect x={thumbX} y={thumbY} width={thumbW} height={thumbH} fill={tpl.thumbBase} />
          <circle cx={thumbX + thumbW * 0.72} cy={thumbY + thumbH * 0.3} r={thumbH * 0.13} fill={color} opacity={0.88} />
          <path
            d={`M${thumbX} ${hillY} L${thumbX} ${thumbY + thumbH * 0.68} Q${thumbX + thumbW * 0.22} ${thumbY + thumbH * 0.36} ${thumbX + thumbW * 0.48} ${thumbY + thumbH * 0.62} Q${thumbX + thumbW * 0.72} ${thumbY + thumbH * 0.44} ${thumbX + thumbW} ${thumbY + thumbH * 0.7} L${thumbX + thumbW} ${hillY} Z`}
            fill={color}
            opacity={0.32}
          />
          <path
            d={`M${thumbX} ${hillY} L${thumbX} ${thumbY + thumbH * 0.82} Q${thumbX + thumbW * 0.3} ${thumbY + thumbH * 0.58} ${thumbX + thumbW * 0.62} ${thumbY + thumbH * 0.8} Q${thumbX + thumbW * 0.84} ${thumbY + thumbH * 0.68} ${thumbX + thumbW} ${thumbY + thumbH * 0.82} L${thumbX + thumbW} ${hillY} Z`}
            fill={color}
            opacity={0.55}
          />
        </g>,
      );
    }

    // 오른쪽: 박수 · 기간 · 동행 pill
    const nightsSize = clamp(rowH * 0.17, 20, 34);
    const dateSize = clamp(rowH * 0.1, 14, 19);
    cardNodes.push(
      <text key={`ni-${i}`} x={rightX} y={cy - rowH * 0.04} textAnchor="end" fontFamily={FONT_SERIF} fontSize={nightsSize} fontWeight={800} fill={color}>
        {s.nights}박
      </text>,
      <text key={`dr-${i}`} x={rightX} y={cy + rowH * 0.13} textAnchor="end" fontFamily={FONT_SANS} fontSize={dateSize} fill={tpl.muted}>
        {s.dateRange}
      </text>,
    );
    if (s.audience) {
      const pillSize = clamp(rowH * 0.085, 13, 16);
      const pillW = textWidth(s.audience, pillSize) + 24;
      const pillH = pillSize + 14;
      const pillX = rightX - pillW;
      const pillY = cy + rowH * 0.17;
      cardNodes.push(
        <g key={`pill-${i}`}>
          <rect x={pillX} y={pillY} width={pillW} height={pillH} rx={pillH / 2} fill={tpl.monochrome ? "#f0f0f0" : color} opacity={tpl.monochrome ? 1 : 0.14} />
          <text x={pillX + pillW / 2} y={pillY + pillH / 2 + pillSize * 0.36} textAnchor="middle" fontFamily={FONT_SANS} fontSize={pillSize} fontWeight={700} fill={tpl.monochrome ? tpl.text : color}>
            {s.audience}
          </text>
        </g>,
      );
    }
  });

  // ── 3) Right vector map ──────────────────────────────────────
  const pinSources = segs
    .map((s, idx) => ({ s, idx }))
    .filter((x) => typeof x.s.lat === "number" && typeof x.s.lng === "number") as {
    s: (typeof segs)[number];
    idx: number;
  }[];
  const projection: Projection = fitProjection(
    pinSources.map((p) => ({ lat: p.s.lat as number, lng: p.s.lng as number })),
    mapRect,
    compact ? 0.15 : 0.17,
    0.35,
  );

  // 핀 위치(같은 곳에 몰린 핀은 살짝 흩어 배치)
  const pins: PinState[] = pinSources.map((p) => {
    const [tx, ty] = projection.project(p.s.lng as number, p.s.lat as number);
    return {
      no: p.s.no,
      segIndex: p.idx,
      tx,
      ty,
      x: tx,
      y: ty,
      color: tpl.monochrome ? tpl.accent : p.s.color,
      title: p.s.title,
      sub: `${p.s.nights}박 · ${p.s.dateRange}`,
    };
  });
  // 클러스터(서로 48px 안) 묶음 → 원형으로 펼침
  const groupOf: number[] = pins.map(() => -1);
  let groupCount = 0;
  for (let i = 0; i < pins.length; i++) {
    if (groupOf[i] !== -1) continue;
    const members = [i];
    groupOf[i] = groupCount;
    for (let j = i + 1; j < pins.length; j++) {
      if (groupOf[j] !== -1) continue;
      const d = Math.hypot(pins[i].tx - pins[j].tx, pins[i].ty - pins[j].ty);
      if (d < 48) {
        members.push(j);
        groupOf[j] = groupCount;
      }
    }
    if (members.length > 1) {
      const cxm = members.reduce((a, m) => a + pins[m].tx, 0) / members.length;
      const cym = members.reduce((a, m) => a + pins[m].ty, 0) / members.length;
      const radius = members.length === 2 ? 34 : members.length === 3 ? 44 : 52;
      members.forEach((m, k) => {
        const ang = (-Math.PI / 2) + (k * 2 * Math.PI) / members.length;
        pins[m].x = cxm + radius * Math.cos(ang);
        pins[m].y = cym + radius * Math.sin(ang);
      });
    }
    groupCount++;
  }
  const pinByNo = new Map(pins.map((p) => [p.no, p]));

  const placedBoxes: Box[] = [];
  const pinR = compact ? 20 : 22;

  // 범례
  const presentModes = [...new Set(model.transfers.map((t) => t.mode))];
  const legendRows = presentModes.map((m) => ({ mode: m, color: tpl.modeColors[m], label: modeLabelOf(m) }));
  const legendW = 196;
  const legendH = 40 + legendRows.length * 29;
  const legendBox: Box = { x: mapRect.x + 18, y: mapRect.y + 18, w: legendW, h: legendH };
  placedBoxes.push(legendBox);

  // 핀 원 자체도 충돌 영역에 넣는다
  for (const p of pins) placedBoxes.push({ x: p.x - pinR, y: p.y - pinR, w: pinR * 2, h: pinR * 2 });

  const mapInner: Box = { x: mapRect.x, y: mapRect.y, w: mapRect.w, h: mapRect.h };

  // 라벨 배치 도우미: 후보 위치 중 겹치지 않는 첫 번째
  const tryPlace = (w: number, h: number, candidates: [number, number][]): Box | null => {
    for (const [cx, cy] of candidates) {
      const b: Box = { x: cx, y: cy, w, h };
      if (!inside(b, mapInner, 10)) continue;
      if (placedBoxes.some((pb) => overlaps(inflate(b, 5), pb))) continue;
      placedBoxes.push(b);
      return b;
    }
    return null;
  };

  const mapCx = mapRect.x + mapRect.w / 2;
  const mapCy = mapRect.y + mapRect.h / 2;

  // 핀 라벨
  const labelEls: ReactElement[] = [];
  const lf1 = compact ? 21 : 23;
  const lf2 = compact ? 14 : 15;
  for (const p of pins) {
    const w = Math.max(textWidth(p.title, lf1), textWidth(p.sub, lf2)) + 24;
    const h = lf1 + lf2 + 24;
    const gap = pinR + 12;
    const cands: [number, number][] = [];
    if (p.x > mapCx) {
      cands.push([p.x - gap - w, p.y - h / 2], [p.x - gap * 0.6 - w, p.y - gap - h], [p.x - gap * 0.6 - w, p.y + gap]);
    } else {
      cands.push([p.x + gap, p.y - h / 2], [p.x + gap * 0.6, p.y - gap - h], [p.x + gap * 0.6, p.y + gap]);
    }
    cands.push([p.x - w / 2, p.y - gap - h], [p.x - w / 2, p.y + gap], [p.x - gap - w, p.y - h / 2], [p.x + gap, p.y - h / 2]);
    const box = tryPlace(w, h, cands);
    if (!box) continue;
    labelEls.push(
      <g key={`label-${p.no}`}>
        <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={10} fill={tpl.calloutBg} stroke={p.color} strokeWidth={2.2} />
        <text x={box.x + 12} y={box.y + 12 + lf1} fontFamily={FONT_SERIF} fontSize={lf1} fontWeight={800} fill={tpl.calloutText}>
          {p.title}
        </text>
        <text x={box.x + 12} y={box.y + 12 + lf1 + lf2 + 4} fontFamily={FONT_SANS} fontSize={lf2} fill={tpl.calloutMuted}>
          {p.sub}
        </text>
      </g>,
    );
  }

  // 경로 화살표 + 소요시간 콜아웃
  const arrowEls: ReactElement[] = [];
  const calloutEls: ReactElement[] = [];
  const cf1 = compact ? 15 : 16;
  const cf2 = compact ? 13 : 14;
  model.transfers.forEach((t, ti) => {
    const a = pinByNo.get(t.from);
    const b = pinByNo.get(t.to);
    if (!a || !b) return;
    const color = tpl.modeColors[t.mode];
    const dashed = t.mode === "flight";
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 8) return;
    const bend = clamp(dist * 0.2, 42, 150) * (ti % 2 === 0 ? 1 : -1);
    const nx = -dy / dist;
    const ny = dx / dist;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const ctrlX = mx + nx * bend;
    const ctrlY = my + ny * bend;

    // 베지어 위 점 (t)
    const bez = (u: number): [number, number] => {
      const v = 1 - u;
      return [v * v * a.x + 2 * v * u * ctrlX + u * u * b.x, v * v * a.y + 2 * v * u * ctrlY + u * u * b.y];
    };
    // 핀 원에 닿기 전에서 시작/끝
    const r0 = pinR + 6;
    const tStart = Math.min(0.35, r0 / dist);
    const tEnd = Math.max(0.6, 1 - (r0 + 14) / dist);
    const [sx, sy] = bez(tStart);
    const [ex, ey] = bez(tEnd);
    // 화살촉 방향 = tEnd 근처 접선
    const [ex2, ey2] = bez(Math.min(1, tEnd + 0.02));
    const ang = Math.atan2(ey2 - ey, ex2 - ex);
    const headLen = compact ? 15 : 17;
    const headW = compact ? 8 : 9;
    const tipX = ex + Math.cos(ang) * headLen;
    const tipY = ey + Math.sin(ang) * headLen;
    const bx = ex + Math.cos(ang) * 2;
    const by = ey + Math.sin(ang) * 2;
    const hx1 = bx + Math.cos(ang + Math.PI / 2) * headW;
    const hy1 = by + Math.sin(ang + Math.PI / 2) * headW;
    const hx2 = bx + Math.cos(ang - Math.PI / 2) * headW;
    const hy2 = by + Math.sin(ang - Math.PI / 2) * headW;
    // 시작점은 컨트롤 쪽을 향하도록
    const [sx2, sy2] = bez(Math.min(1, tStart + 0.02));
    const startAng = Math.atan2(sy2 - sy, sx2 - sx);
    const startX = sx - Math.cos(startAng) * 10;

    arrowEls.push(
      <path
        key={`arr-${ti}`}
        d={`M${startX} ${sy} Q${ctrlX} ${ctrlY} ${ex} ${ey}`}
        fill="none"
        stroke={color}
        strokeWidth={compact ? 5 : 6}
        strokeLinecap="round"
        strokeDasharray={dashed ? "14 11" : undefined}
      />,
      <path
        key={`head-${ti}`}
        d={`M${tipX} ${tipY} L${hx1} ${hy1} L${hx2} ${hy2} Z`}
        fill={color}
      />,
    );

    // 콜아웃
    const line1 = `${t.modeLabel}${t.durationLabel ? ` ${t.durationLabel}` : ""}`;
    const line2 = [t.distanceKm ? `${t.distanceKm.toLocaleString("ko-KR")}km` : "", t.note].filter(Boolean).join(" · ");
    if (!line1 && !line2) return;
    const w = Math.max(textWidth(line1, cf1), textWidth(line2, cf2)) + 24;
    const h = line2 ? cf1 + cf2 + 22 : cf1 + 16;
    const [qx, qy] = bez(0.5);
    const c: [number, number][] = [
      [qx + 14, qy - h / 2],
      [qx - 14 - w, qy - h / 2],
      [qx - w / 2, qy - 14 - h],
      [qx - w / 2, qy + 14],
      [qx + 24, qy - h - 12],
      [qx - w - 24, qy - h - 12],
      [qx + 24, qy + 12],
      [qx - w - 24, qy + 12],
    ];
    const box = tryPlace(w, h, c);
    if (!box) return;
    calloutEls.push(
      <g key={`co-${ti}`}>
        <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={8} fill={tpl.calloutBg} stroke={color} strokeWidth={2} />
        <text x={box.x + 12} y={box.y + 11 + cf1} fontFamily={FONT_SANS} fontSize={cf1} fontWeight={700} fill={tpl.calloutText}>
          {line1}
        </text>
        {line2 ? (
          <text x={box.x + 12} y={box.y + 11 + cf1 + cf2 + 3} fontFamily={FONT_SANS} fontSize={cf2} fill={tpl.calloutMuted}>
            {line2}
          </text>
        ) : null}
      </g>,
    );
  });

  // 도착·귀국 항공 콜아웃
  const flightCallouts: ReactElement[] = [];
  const flightColor = tpl.modeColors.flight;
  const addFlightCallout = (key: string, flight: InfographicModel["flights"][number], pin: PinState, head: string) => {
    const lines = [`${flight.label} ${head}`.trim(), `${flight.flightNo} ${flight.dep}`.trim(), `→ ${flight.arr}`.trim()];
    const sizes = [compact ? 15 : 16, compact ? 15 : 16, compact ? 14 : 15];
    const w = Math.max(...lines.map((l, li) => textWidth(l, sizes[li]))) + 26;
    const h = sizes.reduce((a, v) => a + v, 0) + 26;
    const gap = pinR + 14;
    const cands: [number, number][] = pin.x > mapCx
      ? [[pin.x - gap - w, pin.y + gap * 0.4], [pin.x - gap - w, pin.y - gap - h], [pin.x - w / 2, pin.y + gap + 8], [pin.x - w / 2, pin.y - gap - h - 8]]
      : [[pin.x + gap, pin.y + gap * 0.4], [pin.x + gap, pin.y - gap - h], [pin.x - w / 2, pin.y + gap + 8], [pin.x - w / 2, pin.y - gap - h - 8]];
    cands.push([pin.x + gap, pin.y - h / 2], [pin.x - gap - w, pin.y - h / 2]);
    const box = tryPlace(w, h, cands);
    if (!box) return;
    flightCallouts.push(
      <g key={key}>
        <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={8} fill={tpl.calloutBg} stroke={flightColor} strokeWidth={2.2} />
        <text x={box.x + 13} y={box.y + 14 + sizes[0]} fontFamily={FONT_SANS} fontSize={sizes[0]} fontWeight={800} fill={flightColor}>
          {lines[0]}
        </text>
        <text x={box.x + 13} y={box.y + 16 + sizes[0] + sizes[1]} fontFamily={FONT_SANS} fontSize={sizes[1]} fontWeight={600} fill={tpl.calloutText}>
          {lines[1]}
        </text>
        <text x={box.x + 13} y={box.y + 17 + sizes[0] + sizes[1] + sizes[2]} fontFamily={FONT_SANS} fontSize={sizes[2]} fill={tpl.calloutMuted}>
          {lines[2]}
        </text>
      </g>,
    );
  };
  const firstPin = pins.find((p) => {
    const s = segs[p.segIndex];
    return s && s.kind === "stay";
  });
  const lastPin = [...pins].reverse().find((p) => {
    const s = segs[p.segIndex];
    return s && s.kind === "stay";
  });
  if (showFlights && firstPin) addFlightCallout("fc-arr", model.flights[0], firstPin, "도착");
  if (showFlights && model.flights.length > 1 && lastPin) addFlightCallout("fc-ret", model.flights[model.flights.length - 1], lastPin, "귀국");

  const landPaths = landPathStrings(projection);
  const geoLabels = GEO_LABELS.filter((g) => {
    const [x, y] = projection.project(g.lng, g.lat);
    return inRect(x, y, mapRect, 30);
  });

  const pinEls = pins.map((p) => (
    <g key={`pin-${p.no}`}>
      {Math.hypot(p.x - p.tx, p.y - p.ty) > 8 ? (
        <line x1={p.tx} y1={p.ty} x2={p.x} y2={p.y} stroke={tpl.coast} strokeWidth={1.5} strokeDasharray="4 4" />
      ) : null}
      {Math.hypot(p.x - p.tx, p.y - p.ty) > 8 ? <circle cx={p.tx} cy={p.ty} r={4} fill={p.color} /> : null}
      <circle cx={p.x} cy={p.y} r={pinR} fill={p.color} stroke={tpl.calloutBg} strokeWidth={4} />
      <text x={p.x} y={p.y + pinR * 0.36} textAnchor="middle" fontFamily={FONT_SANS} fontSize={pinR * 1.02} fontWeight={800} fill={tpl.pinText}>
        {p.no}
      </text>
    </g>
  ));

  // ── 4) Flight cards ─────────────────────────────────────────
  const flightNodes: ReactElement[] = [];
  if (showFlights) {
    const n = model.flights.length;
    const gap = 18;
    const cw = (W - PAD * 2 - gap * (n - 1)) / n;
    const ch = flightH;
    model.flights.forEach((f, i) => {
      const x = PAD + i * (cw + gap);
      const y = flightsTop;
      const body = f.airline ? `${f.flightNo} ${f.routeNote} · ${f.airline}`.replace(/\s+/g, " ").trim() : `${f.flightNo} ${f.routeNote}`.trim();
      flightNodes.push(
        <g key={`fl-${i}`}>
          <rect x={x} y={y} width={cw} height={ch} rx={16} fill={tpl.flightBg} stroke={tpl.flightBorder} strokeWidth={2} />
          <rect x={x} y={y + 14} width={7} height={ch - 28} rx={3.5} fill={tpl.flightBar} />
          <text x={x + 28} y={y + 44} fontFamily={FONT_SANS} fontSize={fitSize(f.label, cw - 48, 25, 15)} fontWeight={800} fill={tpl.title}>
            {f.label}
          </text>
          <text x={x + 28} y={y + 84} fontFamily={FONT_SANS} fontSize={fitSize(body, cw - 48, 21, 13)} fontWeight={700} fill={tpl.text}>
            {body}
          </text>
          <text x={x + 28} y={y + 122} fontFamily={FONT_SANS} fontSize={fitSize(f.dep, cw - 48, 18, 12)} fill={tpl.muted}>
            {f.dep}
          </text>
          <text x={x + 28} y={y + 150} fontFamily={FONT_SANS} fontSize={fitSize(`→ ${f.arr}`, cw - 48, 18, 12)} fill={tpl.muted}>
            → {f.arr}
          </text>
          {f.transfer && f.transfer !== f.dep ? (
            <text x={x + 28} y={y + 182} fontFamily={FONT_SANS} fontSize={16} fill={tpl.muted}>
              {f.transfer}
            </text>
          ) : null}
          {f.price ? (
            <text x={x + 28} y={y + 210} fontFamily={FONT_SANS} fontSize={17} fontWeight={700} fill={tpl.accent}>
              {f.price}
            </text>
          ) : null}
        </g>,
      );
    });
  }

  // ── 5) Party gantt bar ──────────────────────────────────────
  const partyNodes: ReactElement[] = [];
  if (showParty) {
    const labelX = PAD;
    const trackX = PAD + (portrait ? 150 : 176);
    const trackW = W - PAD - trackX;
    partyNodes.push(
      <text key="pt-label" x={labelX} y={partyTop + 34} fontFamily={FONT_SANS} fontSize={portrait ? 19 : 21} fontWeight={800} fill={tpl.text}>
        함께하는 기간
      </text>,
    );
    const startMs = Math.min(...model.parties.map((p) => Date.parse(p.startDate)));
    const endMs = Math.max(...model.parties.map((p) => Date.parse(p.endDate)));
    const span = Math.max(1, endMs - startMs);
    const n = model.parties.length;
    const laneH = n === 1 ? 26 : 18;
    const laneGap = n === 1 ? 0 : 6;
    const totalH = n * laneH + (n - 1) * laneGap;
    const top = partyTop + Math.max(8, 48 - totalH / 2);
    partyNodes.push(<rect key="pt-track" x={trackX} y={top} width={trackW} height={totalH} rx={Math.min(12, laneH / 2)} fill={tpl.partyTrack} />);
    model.parties.forEach((p, i) => {
      const x1 = trackX + ((Date.parse(p.startDate) - startMs) / span) * trackW;
      const x2 = trackX + ((Date.parse(p.endDate) - startMs) / span) * trackW;
      const y = top + i * (laneH + laneGap);
      const w = Math.max(24, x2 - x1);
      const label = `${p.name} ${p.start}~${p.end}`;
      const fs = n === 1 ? 15 : 13;
      const inside = w > textWidth(label, fs) + 24;
      partyNodes.push(
        <rect key={`pt-bar-${i}`} x={x1} y={y} width={w} height={laneH} rx={laneH / 2} fill={p.color} />,
        <text
          key={`pt-text-${i}`}
          x={inside ? x1 + 14 : Math.min(trackX + trackW - textWidth(label, fs), x1 + w + 10)}
          y={y + laneH / 2 + fs * 0.36}
          fontFamily={FONT_SANS}
          fontSize={fs}
          fontWeight={700}
          fill={inside ? tpl.pinText : tpl.muted}
        >
          {label}
        </text>,
      );
    });
  }

  // ── 조립 ─────────────────────────────────────────────────────
  return (
    <svg
      id={svgId}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      role="img"
      aria-label={ariaLabel ?? `${model.title} 동선지도`}
      className={className}
      style={{ display: "block", width: "100%", height: "auto", ...style }}
    >
      <defs>
        <clipPath id={idMapClip}>
          <rect x={mapRect.x} y={mapRect.y} width={mapRect.w} height={mapRect.h} rx={22} />
        </clipPath>
        <clipPath id={idPanelClip}>
          <rect x={leftRect.x} y={leftRect.y} width={leftRect.w} height={leftRect.h} rx={22} />
        </clipPath>
        {thumbDefs}
      </defs>

      <rect x={0} y={0} width={W} height={H} fill={tpl.bg} />

      {/* 1) Header */}
      <text x={PAD} y={titleY} fontFamily={FONT_SERIF} fontSize={titleSize} fontWeight={800} fill={tpl.title}>
        {model.title}
      </text>
      <text x={PAD} y={subY} fontFamily={FONT_SANS} fontSize={subSize} fill={tpl.muted}>
        {model.subtitle}
      </text>

      {/* 2) Left segment cards */}
      <rect x={leftRect.x} y={leftRect.y} width={leftRect.w} height={leftRect.h} rx={22} fill={tpl.panelBg} stroke={tpl.panelBorder} strokeWidth={2} />
      <g clipPath={`url(#${idPanelClip})`}>{cardNodes}</g>

      {/* 3) Right map */}
      <g clipPath={`url(#${idMapClip})`}>
        <rect x={mapRect.x} y={mapRect.y} width={mapRect.w} height={mapRect.h} fill={tpl.sea} />
        {landPaths.map((d, i) => (
          <path key={`land-${i}`} d={d} fill={tpl.land} stroke={tpl.coast} strokeWidth={1.6} strokeLinejoin="round" />
        ))}
        {geoLabels.map((g) => {
          const [x, y] = projection.project(g.lng, g.lat);
          return (
            <text key={g.name} x={x} y={y} textAnchor="middle" fontFamily={FONT_SANS} fontSize={compact ? 19 : 22} letterSpacing={2} fill={tpl.seaLabel}>
              {g.name}
            </text>
          );
        })}
        {arrowEls}
        {pinEls}
        {labelEls}
        {calloutEls}
        {flightCallouts}
        {/* 범례 */}
        <g>
          <rect x={legendBox.x} y={legendBox.y} width={legendBox.w} height={legendBox.h} rx={12} fill={tpl.legendBg} stroke={tpl.legendBorder} strokeWidth={1.8} />
          <text x={legendBox.x + 14} y={legendBox.y + 27} fontFamily={FONT_SANS} fontSize={17} fontWeight={800} fill={tpl.calloutText}>
            이동 수단
          </text>
          {legendRows.map((r, i) => {
            const ly = legendBox.y + 48 + i * 29;
            return (
              <g key={r.mode}>
                <line
                  x1={legendBox.x + 14}
                  x2={legendBox.x + 62}
                  y1={ly - 5}
                  y2={ly - 5}
                  stroke={r.color}
                  strokeWidth={4.5}
                  strokeLinecap="round"
                  strokeDasharray={r.mode === "flight" ? "8 6" : undefined}
                />
                <text x={legendBox.x + 74} y={ly} fontFamily={FONT_SANS} fontSize={16} fill={tpl.calloutText}>
                  {r.label}
                </text>
              </g>
            );
          })}
        </g>
      </g>
      <rect x={mapRect.x} y={mapRect.y} width={mapRect.w} height={mapRect.h} rx={22} fill="none" stroke={tpl.panelBorder} strokeWidth={2} />

      {/* 4) Flight cards */}
      {flightNodes}

      {/* 5) Party bar */}
      {partyNodes}

      {/* 6) Footer */}
      <text x={PAD} y={H - 16} fontFamily={FONT_SANS} fontSize={fitSize(`※ ${model.disclaimer}`, W - PAD * 2 - (model.watermark ? 360 : 0), compact ? 15 : 17, 11)} fill={tpl.footer}>
        ※ {model.disclaimer}
      </text>
      {model.watermark ? (
        <text x={W - PAD} y={H - 16} textAnchor="end" fontFamily={FONT_SANS} fontSize={compact ? 15 : 17} fontWeight={700} fill={tpl.footer}>
          {model.watermark}
        </text>
      ) : null}
    </svg>
  );
}

function modeLabelOf(mode: string): string {
  switch (mode) {
    case "train":
      return "기차";
    case "car":
      return "렌터카";
    case "flight":
      return "비행기";
    case "bus":
      return "버스·트램";
    case "ferry":
      return "페리";
    case "walk":
      return "도보";
    default:
      return mode;
  }
}
