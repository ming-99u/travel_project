import { notFound, redirect } from "next/navigation";
import { DEMO_HUB_PATH } from "@/lib/data/trip";

/**
 * 옛/잘못된 공개 여행 주소(/trips/public/1) 호환 리다이렉트.
 * 관리자 공개 여행의 실제 공개 주소는 국가/도시/시리즈 경로(DEMO_HUB_PATH)이며,
 * 무로그인 열람이 규칙이라 로그인 게이트 없이 그 주소로 보낸다.
 * 홈 카드 링크 자체는 DEMO_HUB_PATH 를 쓰지만, 이 경로로 들어온 방문이
 * [country]/[city]/[slug] 동적 라우트에 걸려 404 빈 화면이 되지 않게 한다.
 */
export default async function LegacyPublicTripPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (decodeURIComponent(id) !== "1") notFound();
  redirect(DEMO_HUB_PATH);
}
