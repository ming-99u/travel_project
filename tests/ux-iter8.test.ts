import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { isTextEditingTarget, pushSnapshot, shouldSnapshot, UNDO_COALESCE_MS, UNDO_MAX } from "../lib/undo";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("되돌리기: 연속 타이핑은 한 묶음, 간격이 벌어지면 새 스냅샷", () => {
  assert.equal(shouldSnapshot(null, 1000), true);
  assert.equal(shouldSnapshot(1000, 1000 + UNDO_COALESCE_MS - 1), false);
  assert.equal(shouldSnapshot(1000, 1000 + UNDO_COALESCE_MS), true);
});

test("되돌리기: 스냅샷 상한을 넘으면 오래된 것부터 버린다", () => {
  let stack: number[] = [];
  for (let i = 0; i < UNDO_MAX + 5; i++) stack = pushSnapshot(stack, i);
  assert.equal(stack.length, UNDO_MAX);
  assert.equal(stack[0], 5);
  assert.equal(stack[stack.length - 1], UNDO_MAX + 4);
});

test("되돌리기: 텍스트 입력 중에는 Ctrl+Z를 가로채지 않는다", () => {
  assert.equal(isTextEditingTarget({ tagName: "INPUT" } as unknown as EventTarget), true);
  assert.equal(isTextEditingTarget({ tagName: "TEXTAREA" } as unknown as EventTarget), true);
  assert.equal(isTextEditingTarget({ tagName: "SELECT" } as unknown as EventTarget), true);
  assert.equal(isTextEditingTarget({ tagName: "DIV", isContentEditable: true } as unknown as EventTarget), true);
  assert.equal(isTextEditingTarget({ tagName: "BUTTON" } as unknown as EventTarget), false);
  assert.equal(isTextEditingTarget(null), false);
});

test("자동 저장: 편집 즉시 로컬 미러 + 떠날 때 flush + 실패 시 다시 저장", () => {
  const src = read("components/PlannerWorkspace.tsx");
  // 로컬 미러는 디바운스 타이머 밖에서 바로 쓴다
  const mirrorIdx = src.indexOf("window.localStorage.setItem(storageKey(tripId), JSON.stringify(state))");
  const timerIdx = src.indexOf("saveTimer.current = window.setTimeout");
  assert.ok(mirrorIdx > -1 && timerIdx > -1 && mirrorIdx < timerIdx, "미러가 타이머보다 먼저여야 한다");
  assert.match(src, /pagehide/);
  assert.match(src, /visibilitychange/);
  assert.match(src, /keepalive: true/);
  assert.match(src, /다시 저장/);
  assert.match(src, /travel-project:dirty:/);
  // 되돌리기 버튼 + 단축키
  assert.match(src, /data-testid="undo-button"/);
  assert.match(src, /isTextEditingTarget\(e\.target\)/);
});

test("터치 영역: 팁·제휴 링크 삭제 버튼 44px", () => {
  assert.match(read("components/planner/DaysTab.tsx"), /ml-auto inline-flex min-h-11 items-center px-2 text-sm text-red-700 underline/);
  assert.match(read("components/planner/PublishTab.tsx"), /inline-flex min-h-11 items-center px-2 text-sm text-red-700 underline/);
});
