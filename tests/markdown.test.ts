import test from "node:test";
import assert from "node:assert/strict";
import { escapeHtml, markdownToText, renderMarkdown } from "../lib/markdown";

test("renderMarkdown: 제목·문단·줄바꿈·목록·인용·구분선", () => {
  const html = renderMarkdown("## 둘째 날\n\n첫 줄\n둘째 줄\n\n- 하나\n- 둘\n\n1. 일\n2. 이\n\n> 인용\n\n---");
  assert.match(html, /<h2>둘째 날<\/h2>/);
  assert.match(html, /<p>첫 줄<br \/>둘째 줄<\/p>/);
  assert.match(html, /<ul><li>하나<\/li><li>둘<\/li><\/ul>/);
  assert.match(html, /<ol><li>일<\/li><li>이<\/li><\/ol>/);
  assert.match(html, /<blockquote>인용<\/blockquote>/);
  assert.match(html, /<hr \/>/);
});

test("renderMarkdown: HTML 은 항상 이스케이프된다 (XSS 방지)", () => {
  const html = renderMarkdown('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>');
  assert.equal(html.includes("<script>"), false);
  assert.equal(html.includes("<img"), false);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test("renderMarkdown: 링크는 http(s)만 허용하고 rel 을 강제한다", () => {
  const ok = renderMarkdown("[아고다](https://www.agoda.com/x?a=1&b=2)");
  assert.match(ok, /<a href="https:\/\/www\.agoda\.com\/x\?a=1&amp;b=2" target="_blank" rel="noopener noreferrer nofollow">아고다<\/a>/);
  const bad = renderMarkdown("[자바스크립트](javascript:alert(1))");
  assert.equal(bad.includes("javascript:"), false);
  assert.equal(bad.includes("<a "), false);
});

test("renderMarkdown: 굵게·기울임·인라인 코드·코드 블록", () => {
  const html = renderMarkdown("**굵게** 와 *기울임* 과 `code <b>`\n\n```\nconst a = 1 < 2;\n```");
  assert.match(html, /<strong>굵게<\/strong>/);
  assert.match(html, /<em>기울임<\/em>/);
  assert.match(html, /<code>code &lt;b&gt;<\/code>/);
  assert.match(html, /<pre><code>const a = 1 &lt; 2;<\/code><\/pre>/);
});

test("markdownToText: 문법을 걷어낸 요약 문자열", () => {
  assert.equal(markdownToText("## 제목\n\n[링크](https://a.com) 와 **굵게**"), "제목 링크 와 굵게");
  assert.equal(escapeHtml("<a href=\"x\">'&'</a>"), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
});
