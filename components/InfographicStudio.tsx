"use client";

import { useMemo, useRef, useState } from "react";
import type { TripState } from "@/lib/types";
import {
  DEFAULT_INFOGRAPHIC_OPTIONS,
  buildInfographicModel,
  type InfographicOptions,
} from "@/lib/infographic/model";
import { PRESETS, PRESET_ORDER, TEMPLATES, TEMPLATE_ORDER, type PresetKey, type TemplateKey } from "@/lib/infographic/templates";
import { MODE_LABEL } from "@/lib/infographic/templates";
import type { TransferMode } from "@/lib/types";
import InfographicSvg from "@/components/InfographicSvg";
import { svgElementToPng, triggerBlobDownload } from "@/components/InfographicExport";
import ReferenceLinks from "@/components/ReferenceLinks";

interface Props {
  state: TripState;
  update: (mutator: (draft: TripState) => void) => void;
}

const MODES: TransferMode[] = ["train", "car", "flight", "bus", "ferry", "walk"];

function numOrNull(v: string): number | null {
  if (v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export default function InfographicStudio({ state, update }: Props) {
  const [options, setOptions] = useState<InfographicOptions>(() => ({
    ...DEFAULT_INFOGRAPHIC_OPTIONS,
    template: (state.hero?.templateKey as TemplateKey) ?? DEFAULT_INFOGRAPHIC_OPTIONS.template,
    preset: (state.hero?.preset as PresetKey) ?? DEFAULT_INFOGRAPHIC_OPTIONS.preset,
  }));
  const [status, setStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  const model = useMemo(() => buildInfographicModel(state, options), [state, options]);
  const tpl = TEMPLATES[options.template];
  const preset = PRESETS[options.preset];

  const setOpt = <K extends keyof InfographicOptions>(key: K, value: InfographicOptions[K]) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
    setStatus("");
  };

  const onDownload = async () => {
    const svg = previewRef.current?.querySelector("svg");
    if (!svg) return;
    setBusy(true);
    try {
      const blob = await svgElementToPng(svg as SVGSVGElement, {
        width: preset.outW,
        height: preset.outH,
        background: tpl.bg,
      });
      const filename = `${state.trip.handle}-${state.trip.slug}-route-${options.preset}-${options.template}.png`;
      triggerBlobDownload(blob, filename);
      setStatus(`PNG를 저장했어요 · ${(blob.size / 1024).toFixed(0)}KB · ${preset.outW}×${preset.outH}`);
    } catch (e) {
      setStatus(`PNG 저장 실패: ${e instanceof Error ? e.message : "알 수 없는 오류"}`);
    } finally {
      setBusy(false);
    }
  };

  const onSaveHero = () => {
    update((d) => {
      d.hero = { templateKey: options.template, preset: options.preset, savedAt: new Date().toISOString() };
    });
    setStatus("대표 이미지로 저장했어요. 공개 허브(#0) 상단과 발행 준비에 이 동선지도가 들어갑니다.");
  };

  const heroMatches = state.hero?.templateKey === options.template && state.hero?.preset === options.preset;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
      {/* 왼쪽: 설정 */}
      <aside className="order-2 space-y-4 lg:order-1">
        <section className="card p-4">
          <h3 className="label">템플릿</h3>
          <div className="mt-2 grid gap-2">
            {TEMPLATE_ORDER.map((key) => {
              const t = TEMPLATES[key];
              const active = options.template === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setOpt("template", key)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${active ? "border-[var(--ink)] bg-[var(--paper)] shadow-sm" : "border-[var(--line)] hover:border-[var(--muted)]"}`}
                  aria-pressed={active}
                >
                  <div className="flex items-center gap-2">
                    <span className="inline-flex gap-0.5">
                      <i className="h-3.5 w-3.5 rounded-sm border border-black/10" style={{ background: t.bg }} />
                      <i className="h-3.5 w-3.5 rounded-sm border border-black/10" style={{ background: t.title }} />
                      <i className="h-3.5 w-3.5 rounded-sm border border-black/10" style={{ background: t.modeColors.car }} />
                    </span>
                    <span className="text-sm font-bold" style={{ color: "var(--ink)" }}>
                      {t.name}
                    </span>
                  </div>
                  <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
                    {t.note}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <section className="card p-4">
          <h3 className="label">크기</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {PRESET_ORDER.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setOpt("preset", key)}
                aria-pressed={options.preset === key}
                className={`chip ${options.preset === key ? "chip-active" : ""}`}
              >
                {PRESETS[key].name}
              </button>
            ))}
          </div>

          <h3 className="label mt-4">옵션</h3>
          <div className="mt-2 space-y-2 text-sm">
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" className="h-5 w-5 shrink-0" checked={options.mergeSameCity} onChange={(e) => setOpt("mergeSameCity", e.target.checked)} />
              <span>
                같은 도시 연속 숙박 합치기
                <small className="block text-xs" style={{ color: "var(--muted)" }}>멜버른 2박 + 1박 → 멜버른 3박</small>
              </span>
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" className="h-5 w-5 shrink-0" checked={options.showPhotos} onChange={(e) => setOpt("showPhotos", e.target.checked)} />
              <span>구간 썸네일</span>
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" className="h-5 w-5 shrink-0" checked={options.showFlightCards} onChange={(e) => setOpt("showFlightCards", e.target.checked)} />
              <span>하단 항공 카드</span>
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" className="h-5 w-5 shrink-0" checked={options.showPartyBar} onChange={(e) => setOpt("showPartyBar", e.target.checked)} />
              <span>함께하는 기간 바</span>
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" className="h-5 w-5 shrink-0" checked={options.watermark} onChange={(e) => setOpt("watermark", e.target.checked)} />
              <span>
                핸들 워터마크
                <small className="block text-xs" style={{ color: "var(--muted)" }}>공유 카드 하단에 @{state.trip.handle}</small>
              </span>
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" className="h-5 w-5 shrink-0" checked={options.includeAmounts} onChange={(e) => setOpt("includeAmounts", e.target.checked)} />
              <span>
                결제금액 표시 (기본 꺼짐)
                <small className="block text-xs" style={{ color: "var(--muted)" }}>켜면 항공 1인 금액만 표시 · 지출·예산 금액은 절대 들어가지 않아요</small>
              </span>
            </label>
          </div>
          {options.includeAmounts ? (
            <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
              금액 표시가 켜져 있어요. 공유 전에 금액이 보여도 괜찮은지 확인해 주세요. (bookingSecrets·예산·지출은 모델에 아예 들어오지 않습니다)
            </p>
          ) : null}
        </section>

        <section className="card p-4">
          <div className="grid gap-2">
            <button type="button" onClick={onDownload} disabled={busy} className="btn-primary w-full">
              {busy ? "PNG 만드는 중…" : "PNG 다운로드"}
            </button>
            <button type="button" onClick={onSaveHero} className="btn-ghost w-full">
              {heroMatches ? "대표 이미지로 저장됨 ✓" : "대표 이미지로 저장"}
            </button>
          </div>
          <p className="mt-2 min-h-5 text-xs" style={{ color: "var(--muted)" }} aria-live="polite">
            {status || `파일: ${state.trip.handle}-${state.trip.slug}-route-${options.preset}-${options.template}.png`}
          </p>
        </section>
      </aside>

      {/* 오른쪽: 미리보기 + 편집 */}
      <div className="order-1 min-w-0 space-y-4 lg:order-2">
        <div ref={previewRef} className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white shadow-sm" data-testid="infographic-preview">
          <InfographicSvg model={model} idPrefix="studio" />
        </div>

        <details className="card p-4" open={false}>
          <summary className="cursor-pointer text-sm font-bold">구간 카드 · 이동수단 · 항공 카드 편집</summary>
          <div className="mt-4 space-y-5">
            <div>
              <h4 className="label">구간 카드</h4>
              <div className="mt-2 grid gap-2">
                {state.segments.map((s, i) => (
                  <div key={s.id} className="grid gap-2 rounded-xl border border-[var(--line)] p-3 md:grid-cols-[1.2fr_0.8fr_0.5fr_0.7fr_1.2fr_0.5fr]">
                    <input className="input" value={s.title} placeholder="제목" aria-label="제목" onChange={(e) => update((d) => { d.segments[i].title = e.target.value; })} />
                    <input className="input" value={s.region} placeholder="지역 라벨" aria-label="지역 라벨" onChange={(e) => update((d) => { d.segments[i].region = e.target.value; })} />
                    <input className="input" value={s.nights} type="number" min={0} placeholder="박" aria-label="박" onChange={(e) => update((d) => { d.segments[i].nights = Number(e.target.value) || 0; })} />
                    <input className="input" value={s.daysLabel} placeholder="1~3일차" aria-label="1~3일차" onChange={(e) => update((d) => { d.segments[i].daysLabel = e.target.value; })} />
                    <input className="input" value={s.audience} placeholder="부부" aria-label="부부" onChange={(e) => update((d) => { d.segments[i].audience = e.target.value; })} />
                    <input className="input" type="color" value={s.color} title="색" onChange={(e) => update((d) => { d.segments[i].color = e.target.value; })} />
                    <ReferenceLinks place={s.title} context={s.region} showTitle={false} className="md:col-span-6" />
                  </div>
                ))}
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  구간 제목을 바꾸면 동선 카드에 바로 반영돼요.
                </p>
              </div>
            </div>

            <div>
              <h4 className="label">이동수단 · 소요시간 콜아웃</h4>
              <div className="mt-2 grid gap-2">
                {state.transfers.map((t, i) => (
                  <div key={t.id} className="grid gap-2 rounded-xl border border-[var(--line)] p-3 md:grid-cols-[0.6fr_1fr_0.9fr_0.6fr_1.4fr]">
                    <select className="input" value={t.mode} onChange={(e) => update((d) => { d.transfers[i].mode = e.target.value as TransferMode; })}>
                      {MODES.map((m) => (
                        <option key={m} value={m}>{MODE_LABEL[m]}</option>
                      ))}
                    </select>
                    <input className="input" value={t.durationLabel} placeholder="약 3시간" aria-label="약 3시간" onChange={(e) => update((d) => { d.transfers[i].durationLabel = e.target.value; })} />
                    <input className="input" value={t.distanceKm ?? ""} placeholder="거리(km)" aria-label="거리(km)" inputMode="numeric" onChange={(e) => update((d) => { d.transfers[i].distanceKm = numOrNull(e.target.value); })} />
                    <span className="self-center text-xs" style={{ color: "var(--muted)" }}>{t.from}→{t.to}</span>
                    <input className="input" value={t.note} placeholder="메모" aria-label="메모" onChange={(e) => update((d) => { d.transfers[i].note = e.target.value; })} />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="label">항공 카드 (비민감 정보만 — PNR·탑승객 이름 없음)</h4>
              <div className="mt-2 grid gap-2">
                {state.flights.map((f, i) => (
                  <div key={f.id} className="grid gap-2 rounded-xl border border-[var(--line)] p-3 md:grid-cols-3">
                    <input className="input" value={f.label} placeholder="부부 가는 편" aria-label="부부 가는 편" onChange={(e) => update((d) => { d.flights[i].label = e.target.value; })} />
                    <input className="input" value={f.airline} placeholder="항공사" aria-label="항공사" onChange={(e) => update((d) => { d.flights[i].airline = e.target.value; })} />
                    <input className="input" value={f.flightNo} placeholder="KE409" aria-label="KE409" onChange={(e) => update((d) => { d.flights[i].flightNo = e.target.value; })} />
                    <input className="input" value={f.dep} placeholder="인천 2/19(금) 08:00" aria-label="인천 2/19(금) 08:00" onChange={(e) => update((d) => { d.flights[i].dep = e.target.value; })} />
                    <input className="input" value={f.arr} placeholder="멜버른 2/19(금) 20:30" aria-label="멜버른 2/19(금) 20:30" onChange={(e) => update((d) => { d.flights[i].arr = e.target.value; })} />
                    <input className="input" value={f.transfer} placeholder="환승·구간 메모" aria-label="환승·구간 메모" onChange={(e) => update((d) => { d.flights[i].transfer = e.target.value; })} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}
