import { notFound, redirect } from "next/navigation";
import { DEMO_HUB_PATH, getDemoTrip } from "@/lib/data/trip";

/** 짧은 주소 /day/1 → 공개 시리즈의 /au/melbourne/melbourne-2027-7n8d/day/1 로 보낸다 */
export default async function ShortDayRedirect({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params;
  const no = Number(n);
  const total = getDemoTrip().days.length;
  if (!Number.isInteger(no) || no < 1 || no > total) notFound();
  redirect(`${DEMO_HUB_PATH}/day/${no}`);
}
