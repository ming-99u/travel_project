import demoJson from "@/lib/data/demo-trip.json";
import type { TripState } from "@/lib/types";

/** 공개 데모 여행 — 실제 예약번호·이메일·실명은 들어 있지 않은 비식별 샘플 */
export const DEMO_TRIP_ID = "melbourne-2027";
export const DEMO_TRIP_SLUG = "melbourne-2027-7n8d";
export const DEMO_COUNTRY = "au";
export const DEMO_CITY = "melbourne";

/** 서버 컴포넌트에서 쓰는 읽기 전용 데모 여행 (매번 새 사본) */
export function getDemoTrip(): TripState {
  return structuredClone(demoJson) as unknown as TripState;
}

export function publicBasePath(countrySlug: string, citySlug: string, seriesSlug: string): string {
  return `/${countrySlug}/${citySlug}/${seriesSlug}`;
}

export const DEMO_HUB_PATH = publicBasePath(DEMO_COUNTRY, DEMO_CITY, DEMO_TRIP_SLUG);
export const DEMO_APP_PATH = `/app/trips/${DEMO_TRIP_ID}`;
