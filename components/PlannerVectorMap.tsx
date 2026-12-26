import type { SegmentTransfer, TripSegment } from "@/lib/types";
import { MODE_LABEL, TEMPLATES } from "@/lib/infographic/templates";
import { fitProjection, landPathStrings } from "@/lib/infographic/geo";

interface Props {
  segments: TripSegment[];
  transfers: SegmentTransfer[];
  className?: string;
}

const MODE_COLOR: Record<SegmentTransfer["mode"], string> = {
  train: "#2563eb",
  car: "#f97316",
  flight: "#e03131",
  bus: "#0f766e",
  ferry: "#0891b2",
  walk: "#6b7280",
};

/**
 * 키 없이도 동작하는 클린 벡터 지도 (Natural Earth 해안선 + 번호 핀 + 이동수단 경로)
 * Google Maps 키가 있을 때는 GoogleMapPanel 이 이 지도를 대체한다.
 */
export default function PlannerVectorMap({ segments, transfers, className }: Props) {
  const W = 1000;
  const H = 620;
  const tpl = TEMPLATES["ivory-editorial"];
  const pins = segments
    .map((s, i) => ({ s, no: i + 1 }))
    .filter((p) => typeof p.s.lat === "number" && typeof p.s.lng === "number");
  const projection = fitProjection(
    pins.map((p) => ({ lat: p.s.lat as number, lng: p.s.lng as number })),
    { x: 24, y: 24, w: W - 48, h: H - 48 },
    0.2,
    0.35,
  );
  const pinPos = new Map<number, [number, number]>();
  pins.forEach((p) => pinPos.set(p.no, projection.project(p.s.lng as number, p.s.lat as number)));
  const landPaths = landPathStrings(projection);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label="여행 동선 벡터 지도" style={{ display: "block", width: "100%", height: "auto" }}>
      <rect x={0} y={0} width={W} height={H} rx={20} fill={tpl.sea} />
      {landPaths.map((d, i) => (
        <path key={i} d={d} fill={tpl.land} stroke={tpl.coast} strokeWidth={1.4} />
      ))}
      {transfers.map((t, ti) => {
        const a = pinPos.get(t.from);
        const b = pinPos.get(t.to);
        if (!a || !b) return null;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const dist = Math.hypot(dx, dy);
        if (dist < 6) return null;
        const bend = Math.min(90, Math.max(26, dist * 0.2)) * (ti % 2 === 0 ? 1 : -1);
        const cx = (a[0] + b[0]) / 2 + (-dy / dist) * bend;
        const cy = (a[1] + b[1]) / 2 + (dx / dist) * bend;
        return (
          <path
            key={t.id}
            d={`M${a[0]} ${a[1]} Q${cx} ${cy} ${b[0]} ${b[1]}`}
            fill="none"
            stroke={MODE_COLOR[t.mode]}
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray={t.mode === "flight" ? "9 7" : undefined}
            opacity={0.9}
          />
        );
      })}
      {pins.map((p) => {
        const [x, y] = pinPos.get(p.no)!;
        return (
          <g key={p.s.id}>
            <circle cx={x} cy={y} r={16} fill={p.s.color || tpl.accent} stroke="#fffdf9" strokeWidth={3} />
            <text x={x} y={y + 5.5} textAnchor="middle" fontSize={15} fontWeight={800} fill="#fff" fontFamily="sans-serif">
              {p.no}
            </text>
          </g>
        );
      })}
      {/* 범례 */}
      <g>
        <rect x={26} y={26} width={168} height={36 + new Set(transfers.map((t) => t.mode)).size * 24} rx={10} fill="#fffdf9" stroke={tpl.coast} strokeWidth={1.4} />
        <text x={38} y={48} fontSize={13} fontWeight={800} fill={tpl.text} fontFamily="sans-serif">
          이동 수단
        </text>
        {[...new Set(transfers.map((t) => t.mode))].map((m, i) => (
          <g key={m}>
            <line x1={38} x2={74} y1={66 + i * 24} y2={66 + i * 24} stroke={MODE_COLOR[m]} strokeWidth={3.5} strokeDasharray={m === "flight" ? "6 5" : undefined} />
            <text x={84} y={70 + i * 24} fontSize={12} fill={tpl.text} fontFamily="sans-serif">
              {MODE_LABEL[m]}
            </text>
          </g>
        ))}
      </g>
    </svg>
  );
}
