import test from "node:test";
import assert from "node:assert/strict";
import { getDemoTrip } from "../lib/data/trip";
import { buildShareView } from "../lib/share";
import type { TripState } from "../lib/types";

function poisoned(): TripState {
  const s = getDemoTrip();
  s.trip.privateMemo = "MARK_PRIVATE_MEMO";
  s.trip.budgetNote = "MARK_BUDGET_NOTE";
  s.bookings.forEach((b, i) => {
    b.notePrivate = "MARK_BOOKING_NOTE";
    b.name = i === 0 ? "항공 예약 확인번호 #123456" : b.name;
  });
  s.expenses.forEach((e) => {
    e.name = "MARK_EXPENSE_NAME";
    e.payer = "MARK_PAYER_NAME";
  });
  s.stays.forEach((st) => {
    st.namePrivate = "MARK_STAY_PRIVATE_NAME";
    st.notePrivate = "MARK_STAY_PRIVATE_NOTE";
  });
  s.checklists.forEach((g) => g.items.forEach((it) => { if (!it.isPublic) it.text = "MARK_PRIVATE_CHECK"; }));
  s.days.forEach((d) => {
    d.items.forEach((it) => {
      it.note = "MARK_ITEM_PRIVATE_NOTE";
      if (it.publicNote) it.publicNote = "연락처 someone@example.com / 010-1234-5678";
    });
    d.tips.forEach((t) => { if (!t.isPublic) t.text = "MARK_PRIVATE_TIP"; });
  });
  return s;
}

test("buildShareView: 비공개 필드·예약 비밀·지출 내역·결제자 이름이 공유 뷰에 절대 나오지 않는다", () => {
  const json = JSON.stringify(buildShareView(poisoned()));
  for (const marker of [
    "MARK_PRIVATE_MEMO",
    "MARK_BUDGET_NOTE",
    "MARK_BOOKING_NOTE",
    "MARK_EXPENSE_NAME",
    "MARK_PAYER_NAME",
    "MARK_STAY_PRIVATE_NAME",
    "MARK_STAY_PRIVATE_NOTE",
    "MARK_PRIVATE_CHECK",
    "MARK_ITEM_PRIVATE_NOTE",
    "MARK_PRIVATE_TIP",
  ]) {
    assert.equal(json.includes(marker), false, `누출: ${marker}`);
  }
});

test("buildShareView: 남은 문장 안의 이메일·전화·예약번호는 마스킹된다", () => {
  const view = buildShareView(poisoned());
  const json = JSON.stringify(view);
  assert.equal(json.includes("someone@example.com"), false);
  assert.equal(json.includes("010-1234-5678"), false);
  assert.equal(json.includes("#123456"), false);
  assert.equal(json.includes("•••"), true);
});

test("buildShareView: 공개 별칭이 있는 숙소만 이름이 나오고, 비공개 숙소는 '숙소 N'으로 가려진다", () => {
  const s = poisoned();
  s.stays[0].isPublic = true;
  s.stays[0].namePublic = "시내 아파트";
  s.stays[1].isPublic = false;
  s.stays[1].namePublic = "공개 별칭이지만 비공개";
  const view = buildShareView(s);
  assert.equal(view.stays[0].name, "시내 아파트");
  assert.equal(view.stays[1].name, "숙소 2");
  assert.equal(JSON.stringify(view).includes("공개 별칭이지만 비공개"), false);
});

test("buildShareView: 비용은 합계만 담는다 (개별 지출·결제자 없음)", () => {
  const view = buildShareView(getDemoTrip());
  assert.ok(view.budget.planKrw > 0);
  assert.ok(view.budget.spentKrw > 0);
  assert.equal((view.budget as unknown as { expenses?: unknown }).expenses, undefined);
  assert.equal(Object.keys(view.budget).sort().join(","), "planKrw,planPerPersonKrw,spentKrw,spentPerPersonKrw");
});

test("buildShareView: 게시 글 카드가 posts 로 들어간다", () => {
  const view = buildShareView(getDemoTrip(), { posts: [{ slug: "day-1", title: "첫째 날", excerpt: "", publishedAt: null }] });
  assert.equal(view.posts.length, 1);
  assert.equal(view.posts[0].slug, "day-1");
});
