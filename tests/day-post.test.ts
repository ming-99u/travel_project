import { test } from "node:test";
import assert from "node:assert/strict";
import { getDemoTrip } from "../lib/data/trip";
import { MELBOURNE_DAY_NARRATIVES } from "../lib/data/day-narratives";
import { buildDay, buildHub } from "../lib/public/build";
import { buildDayPost } from "../lib/public/day-post";

test("일자 상세는 블로그 글 한 편 단위로 내보낼 수 있다", () => {
  const state = getDemoTrip();
  const day = buildDay(state, 2);
  assert.ok(day);
  const post = buildDayPost(
    day,
    MELBOURNE_DAY_NARRATIVES[2],
    [{ label: "필립 아일랜드 투어 예약하기 (마이리얼트립)", url: "https://3ha.in/r/1178553" }],
    "https://travel.mmiinngg.com",
  );
  assert.equal(post.slug, "melbourne-2027-7n8d-day-2");
  assert.equal(post.title, "2일차 · 펭귄을 만나는 긴 하루");
  assert.ok(post.labels.includes("멜버른"));
  assert.equal(
    post.canonicalUrl,
    "https://travel.mmiinngg.com/au/melbourne/melbourne-2027-7n8d/day/2",
  );
  // 시맨틱 HTML + 고지 + 제휴 링크 + 원본 링크
  assert.match(post.htmlBody, /<h2>오늘의 일정<\/h2>/);
  assert.match(post.htmlBody, /수수료가 지급됩니다/);
  assert.match(post.htmlBody, /rel="sponsored nofollow noopener noreferrer"/);
  assert.match(post.htmlBody, /트래블모아 멜버른 7박 8일 2일차/);
  // 개인정보·예약번호 없음
  assert.doesNotMatch(post.htmlBody, /EXP-|851858|231970/);
});

test("모든 일차에 블로그형 본문이 있고 숫자 표기가 겹치지 않는다", () => {
  const state = getDemoTrip();
  for (let no = 1; no <= 8; no += 1) {
    const n = MELBOURNE_DAY_NARRATIVES[no];
    assert.ok(n, `${no}일차 본문`);
    assert.ok(n.paragraphs.length >= 2 && n.flow && n.closing);
    const day = buildDay(state, no);
    assert.ok(day);
    assert.doesNotMatch(day.heading, /#\d/);
    assert.match(day.heading, new RegExp(`^${no}일차 · `));
  }
  const hub = buildHub(state);
  assert.doesNotMatch(hub.heading, /#0/);
  for (const t of hub.toc) assert.equal(t.label, `${t.no}일차`);
});
