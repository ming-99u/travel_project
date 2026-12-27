/**
 * 저장소 전체에 민감정보 패턴(이메일·전화·PNR 형태·예약번호 형태·여권번호 형태…)이
 * 들어갔는지 훑는다. 실제 개인정보 값은 이 스크립트에 적지 않고 패턴 규칙(lib/sensitive)만 쓴다.
 *
 *   npm run check:sensitive
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { scanSensitive } from "../lib/sensitive";
import { LEGAL_CONTACT_EMAIL } from "../components/LegalPage";

const ROOT = process.cwd();
const SKIP_DIRS = new Set(["node_modules", ".next", ".open-next", ".git", ".wrangler", "out", "coverage"]);
const EXT = /\.(ts|tsx|js|jsx|mjs|cjs|json|jsonc|md|mdx|txt|sql|yml|yaml|css|html)$/;
const SELF = new Set(["scripts/check-sensitive.ts", "lib/sensitive.ts", "tests/sensitive.test.ts"]);
// 테스트는 일부러 가짜 이메일·전화번호·PNR 패턴을 넣어 스캐너를 검증한다. 의존성 잠금 파일은 제외.
const SKIP_FILES = [/^tests\//, /^package-lock\.json$/];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(name)) walk(p, out);
    } else if (EXT.test(name)) {
      out.push(p);
    }
  }
  return out;
}

let files = 0;
let hits = 0;
for (const file of walk(ROOT)) {
  const rel = relative(ROOT, file);
  if (SELF.has(rel)) continue;
  if (SKIP_FILES.some((re) => re.test(rel))) continue;
  files++;
  const text = readFileSync(file, "utf8");
  // 개인정보처리방침·이용약관에 의도적으로 공개하는 운영자 문의 이메일만 정확히 제외한다.
  const findings = scanSensitive(text.split(LEGAL_CONTACT_EMAIL).join(""));
  if (findings.length > 0) {
    hits += findings.length;
    // 원문은 찍지 않고 위치만 보고한다
    console.log(`✗ ${rel}: ${findings.length}건 (${[...new Set(findings.map((f) => f.kind))].join(", ")})`);
  }
}
console.log(`\n검사한 파일 ${files}개 · 의심 ${hits}건`);
if (hits > 0) process.exit(1);
