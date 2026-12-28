import type { Metadata } from "next";
import { safeNextPath } from "@/lib/access";
import { authConfig } from "@/lib/server/auth";
import BackButton from "@/components/BackButton";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "로그인",
  robots: { index: false, follow: false, nocache: true },
};

const ERROR_TEXT: Record<string, string> = {
  not_configured: "로그인 설정이 아직 완료되지 않았어요. 관리자가 Google 로그인 키를 등록하면 바로 열려요.",
  invalid_state: "로그인 요청이 만료됐어요. 다시 시도해 주세요.",
  email_unverified: "이메일 인증이 완료된 Google 계정으로 로그인해 주세요.",
  db_unavailable: "서버 준비 중이에요. 잠시 후 다시 시도해 주세요.",
  login_failed: "로그인에 실패했어요. 다시 시도해 주세요.",
  token_exchange_failed: "로그인에 실패했어요. 다시 시도해 주세요.",
  userinfo_failed: "계정 정보를 가져오지 못했어요. 다시 시도해 주세요.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const cfg = await authConfig();
  const errorText = params.error ? (ERROR_TEXT[params.error] ?? "로그인에 실패했어요. 다시 시도해 주세요.") : null;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
      <div>
        <BackButton fallback="/" label="홈" />
      </div>
      <h1 className="mt-6 font-serif text-3xl font-extrabold tracking-tight">로그인하고 내 여행을 설계하세요</h1>
      <p className="mt-3 text-sm leading-6" style={{ color: "var(--muted)" }}>
        내 여행 만들기·편집, 지출·예약 관리, 여행 블로그 작성은 로그인 후 이용할 수 있어요.
        관리자가 공개한 여행과 공유받은 여행은 로그인 없이도 볼 수 있어요.
        {next !== "/app" ? " 로그인하면 원래 보려던 화면으로 바로 돌아가요." : ""}
      </p>

      {errorText ? (
        <p role="alert" className="card mt-5 p-4 text-sm font-semibold" style={{ color: "var(--coral)" }}>
          {errorText}
        </p>
      ) : null}

      {cfg.configured ? (
        <a
          href={`/api/auth/google?next=${encodeURIComponent(next)}`}
          className="btn-primary mt-6 flex min-h-12 items-center justify-center px-5 py-3 text-base font-bold"
        >
          Google로 로그인
        </a>
      ) : (
        <p className="card mt-6 p-4 text-sm" style={{ color: "var(--muted)" }}>
          Google 로그인 준비 중이에요. 그동안 관리자 공개 여행은 홈에서 바로 볼 수 있어요.
        </p>
      )}

      <a href="/" className="mt-4 flex min-h-11 items-center justify-center text-sm font-bold underline">
        로그인 없이 공개 여행 보기
      </a>

      <p className="mt-6 text-center text-xs leading-5" style={{ color: "var(--muted)" }}>
        로그인하면{" "}
        <a href="/terms" className="inline-flex min-h-11 items-center font-bold underline">
          이용약관
        </a>
        과{" "}
        <a href="/privacy" className="inline-flex min-h-11 items-center font-bold underline">
          개인정보처리방침
        </a>
        에 동의한 것으로 봅니다.
      </p>
    </main>
  );
}
