/** 구조화 데이터(JSON-LD) — JSON.stringify 결과의 `<` 를 막아 스크립트 주입을 피한다 */
export default function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
