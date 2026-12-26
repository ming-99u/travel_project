import { redirect } from "next/navigation";
import { DEMO_APP_PATH } from "@/lib/data/trip";

/** 로그인 전 MVP 데모에서는 /app 을 샘플 여행 플래너로 보낸다 */
export default function PlannerIndex() {
  redirect(DEMO_APP_PATH);
}
