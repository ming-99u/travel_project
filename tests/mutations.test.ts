import test from "node:test";
import assert from "node:assert/strict";
import { getDemoTrip } from "../lib/data/trip";
import {
  addBooking,
  addChecklistGroup,
  addChecklistItem,
  addExpense,
  addItem,
  deleteChecklist,
  deleteExpense,
  deleteItem,
  updateBooking,
  updateChecklist,
  updateExpense,
  updateItem,
} from "../lib/trip-mutations";

test("items: 지도 좌표와 함께 일정 추가 → 수정 → 삭제", () => {
  const s = getDemoTrip();
  const before = s.days[0].items.length;
  const out = addItem(s, { dayId: "d1", time: "15:00", text: "멜버른 스카이덱", lat: -37.8226, lng: 144.9644, placeName: "Melbourne Skydeck", address: "7 Riverside Quay" });
  assert.ok(out);
  assert.equal(s.days[0].items.length, before + 1);
  assert.equal(out!.item.lat, -37.8226);
  assert.equal(out!.item.placeName, "Melbourne Skydeck");

  const updated = updateItem(s, out!.item.id, { done: true, time: "15:30", text: "스카이덱 전망대" });
  assert.equal(updated!.done, true);
  assert.equal(updated!.time, "15:30");
  assert.equal(updated!.text, "스카이덱 전망대");

  assert.equal(deleteItem(s, out!.item.id), true);
  assert.equal(s.days[0].items.length, before);
  assert.equal(deleteItem(s, "nope"), false);
});

test("items: 없는 일차거나 빈 텍스트면 추가하지 않는다", () => {
  const s = getDemoTrip();
  assert.equal(addItem(s, { dayId: "d999", text: "x" }), null);
  assert.equal(addItem(s, { dayId: "d1", text: "   " }), null);
});

test("bookings: 추가 · 상태/우선순위 변경 · 삭제", () => {
  const s = getDemoTrip();
  const b = addBooking(s, { name: "렌터카", dateLabel: "2/20", prio: "1", status: 1, notePrivate: "국제면허" });
  assert.ok(b);
  assert.equal(b!.prio, "1");
  assert.equal(b!.status, 1);
  const u = updateBooking(s, b!.id, { status: 2, prio: "9" });
  assert.equal(u!.status, 2);
  assert.equal(u!.prio, "1");
  assert.equal(addBooking(s, { name: "" }), null);
});

test("expenses: paid 체크 · 부분 수정 · 삭제", () => {
  const s = getDemoTrip();
  const e = addExpense(s, { name: "커피", amount: 6.5, currency: "aud", categoryId: "g3", payer: "동행", dayId: "d2", paid: false });
  assert.ok(e);
  assert.equal(e!.currency, "AUD");
  assert.equal(e!.paid, false);
  assert.equal(e!.dayId, "d2");
  const u = updateExpense(s, e!.id, { paid: true, amount: 7 });
  assert.equal(u!.paid, true);
  assert.equal(u!.amount, 7);
  assert.equal(deleteExpense(s, e!.id), true);
  assert.equal(deleteExpense(s, e!.id), false);
  assert.equal(addExpense(s, { name: "x", amount: -1 }), null);
});

test("checklists: 묶음·항목 추가, 완료/공개 토글, 삭제", () => {
  const s = getDemoTrip();
  const g = addChecklistGroup(s, "기념품");
  assert.ok(g);
  const added = addChecklistItem(s, g!.id, "초콜릿");
  assert.ok(added);
  assert.equal(updateChecklist(s, { groupId: g!.id, itemId: added!.item.id, done: true, isPublic: true }), true);
  const item = s.checklists.find((x) => x.id === g!.id)!.items[0];
  assert.equal(item.done, true);
  assert.equal(item.isPublic, true);
  assert.equal(deleteChecklist(s, g!.id, item.id), true);
  assert.equal(s.checklists.find((x) => x.id === g!.id)!.items.length, 0);
  assert.equal(deleteChecklist(s, g!.id), true);
});
