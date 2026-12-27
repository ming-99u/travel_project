/**
 * 동선지도 인포그래픽 템플릿 토큰 (스펙 §5.4.2)
 * 새 템플릿 = 이 레지스트리에 토큰 묶음 하나를 더한다 (DB 마이그레이션 없음).
 */
import type { TransferMode } from "@/lib/types";

export type TemplateKey = "ivory-editorial" | "dark" | "minimal";
export type PresetKey = "editorial" | "portrait" | "og";

export interface TemplateTokens {
  key: TemplateKey;
  name: string;
  note: string;
  bg: string;
  panelBg: string;
  panelBorder: string;
  divider: string;
  title: string;
  text: string;
  muted: string;
  accent: string;
  sea: string;
  land: string;
  coast: string;
  seaLabel: string;
  cardBg: string;
  cardBorder: string;
  thumbBase: string;
  pinText: string;
  calloutBg: string;
  calloutText: string;
  calloutMuted: string;
  flightBg: string;
  flightBorder: string;
  flightBar: string;
  partyTrack: string;
  footer: string;
  legendBg: string;
  legendBorder: string;
  /** 템플릿별 글자 색 통일(미니멀은 번호 원 외엔 무채색) */
  monochrome: boolean;
  modeColors: Record<TransferMode, string>;
}

export const TEMPLATES: Record<TemplateKey, TemplateTokens> = {
  "ivory-editorial": {
    key: "ivory-editorial",
    name: "웜 아이보리 에디토리얼",
    note: "따뜻한 종이 배경 · 세리프 제목 · 컬러 번호 원",
    bg: "#f6f1e8",
    panelBg: "#fffdf9",
    panelBorder: "#e3ddd2",
    divider: "#ece6dc",
    title: "#1f3a5f",
    text: "#2b2a26",
    muted: "#7a756b",
    accent: "#e03131",
    sea: "#dbe9f0",
    land: "#efe9dc",
    coast: "#b9c2c4",
    seaLabel: "#7fa3b5",
    cardBg: "#ffffff",
    cardBorder: "#e3ddd2",
    thumbBase: "#efe9dc",
    pinText: "#ffffff",
    calloutBg: "#fffdf9",
    calloutText: "#2b2a26",
    calloutMuted: "#7a756b",
    flightBg: "#fffdf9",
    flightBorder: "#e3ddd2",
    flightBar: "#e03131",
    partyTrack: "#e6e1d6",
    footer: "#8a857b",
    legendBg: "#fffdf9",
    legendBorder: "#b9c2c4",
    monochrome: false,
    modeColors: { train: "#2563eb", car: "#f97316", flight: "#e03131", bus: "#0f766e", ferry: "#0891b2", walk: "#6b7280" },
  },
  dark: {
    key: "dark",
    name: "다크 트래블",
    note: "짙은 청록 배경 · 형광 포인트 · 빛나는 핀",
    bg: "#0f1820",
    panelBg: "#16222c",
    panelBorder: "#24343f",
    divider: "#22323d",
    title: "#eef3f2",
    text: "#dbe5e3",
    muted: "#8ba3a8",
    accent: "#2ec4b6",
    sea: "#0e1e2a",
    land: "#1b2b33",
    coast: "#2c4552",
    seaLabel: "#3c6072",
    cardBg: "#16222c",
    cardBorder: "#24343f",
    thumbBase: "#1c2c36",
    pinText: "#06201d",
    calloutBg: "#16222c",
    calloutText: "#e6efed",
    calloutMuted: "#8ba3a8",
    flightBg: "#16222c",
    flightBorder: "#24343f",
    flightBar: "#2ec4b6",
    partyTrack: "#22323d",
    footer: "#6c858a",
    legendBg: "#121d26",
    legendBorder: "#2c4552",
    monochrome: false,
    modeColors: { train: "#60a5fa", car: "#fb923c", flight: "#f87171", bus: "#2dd4bf", ferry: "#38bdf8", walk: "#94a3b8" },
  },
  minimal: {
    key: "minimal",
    name: "미니멀 모노",
    note: "흰 배경 · 검정 얇은 선 · 저채도 경로",
    bg: "#ffffff",
    panelBg: "#ffffff",
    panelBorder: "#d9d9d9",
    divider: "#e8e8e8",
    title: "#111111",
    text: "#111111",
    muted: "#777777",
    accent: "#111111",
    sea: "#f4f4f4",
    land: "#ffffff",
    coast: "#c9c9c9",
    seaLabel: "#b3b3b3",
    cardBg: "#ffffff",
    cardBorder: "#d9d9d9",
    thumbBase: "#f1f1f1",
    pinText: "#ffffff",
    calloutBg: "#ffffff",
    calloutText: "#111111",
    calloutMuted: "#777777",
    flightBg: "#ffffff",
    flightBorder: "#d9d9d9",
    flightBar: "#111111",
    partyTrack: "#ececec",
    footer: "#8c8c8c",
    legendBg: "#ffffff",
    legendBorder: "#c9c9c9",
    monochrome: true,
    modeColors: { train: "#222222", car: "#555555", flight: "#999999", bus: "#777777", ferry: "#666666", walk: "#aaaaaa" },
  },
};

export const TEMPLATE_ORDER: TemplateKey[] = ["ivory-editorial", "dark", "minimal"];

export interface PresetDef {
  key: PresetKey;
  name: string;
  /** SVG 좌표계(논리 크기) */
  w: number;
  h: number;
  /** 내보내는 PNG 픽셀 크기 */
  outW: number;
  outH: number;
  compact: boolean;
}

export const PRESETS: Record<PresetKey, PresetDef> = {
  editorial: { key: "editorial", name: "가로 에디토리얼 4:3 (2000×1500)", w: 2000, h: 1500, outW: 2000, outH: 1500, compact: false },
  // 세로형 — 모바일 공유·저장용. 지도 먼저, 도시 목록·항공 카드가 아래로 쌓인다.
  portrait: { key: "portrait", name: "세로 모바일 3:4 (1500×2000)", w: 1500, h: 2000, outW: 1500, outH: 2000, compact: false },
  og: { key: "og", name: "공유·OG (1200×630)", w: 2000, h: 1050, outW: 1200, outH: 630, compact: true },
};

export const PRESET_ORDER: PresetKey[] = ["editorial", "portrait", "og"];

export const MODE_LABEL: Record<TransferMode, string> = {
  train: "기차",
  car: "렌터카",
  flight: "비행기",
  bus: "버스·트램",
  ferry: "페리",
  walk: "도보",
};
