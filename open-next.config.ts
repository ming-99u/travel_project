import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * Cloudflare Workers(OpenNext) 설정.
 * 1차 MVP는 인크리멘탈 캐시·큐 없이 기본 설정으로 배포한다.
 * (공개 여행기 페이지는 엣지 캐시 헤더와 불변 스냅샷으로 Worker 실행을 줄인다)
 */
export default defineCloudflareConfig({});
