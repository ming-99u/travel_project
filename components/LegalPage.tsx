import type { ReactNode } from "react";
import BackButton from "@/components/BackButton";

/** 개인정보처리방침·이용약관에 공개하는 운영자 문의 이메일 (의도적으로 공개하는 연락처) */
export const LEGAL_CONTACT_EMAIL = "gmg0405@gmail.com";

export const LEGAL_EFFECTIVE_DATE = "2026년 12월 27일";

/**
 * 개인정보처리방침(/privacy)·이용약관(/terms) 공용 껍데기.
 * 로그인 없이 누구나 볼 수 있는 공개 페이지이며, 사이트 기본 디자인(종이 배경·세리프 제목·카드)을 따른다.
 */
export default function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-20 pt-6 md:px-6">
      <BackButton fallback="/" label="홈" />
      <nav className="text-xs" style={{ color: "var(--muted)" }} aria-label="위치">
        <a href="/" className="inline-flex min-h-11 items-center hover:underline">
          홈
        </a>{" "}
        <span aria-hidden>›</span>{" "}
        <span className="font-bold" style={{ color: "var(--ink)" }}>
          {title}
        </span>
      </nav>
      <h1 className="mt-2 font-serif text-3xl font-extrabold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm leading-6" style={{ color: "var(--muted)" }}>
        {intro}
      </p>
      <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
        시행일: {LEGAL_EFFECTIVE_DATE}
      </p>

      <div className="card mt-5 space-y-7 p-5 text-sm leading-7 sm:p-7 [&_a]:font-bold [&_a]:underline [&_h2]:font-serif [&_h2]:text-lg [&_h2]:font-extrabold [&_h2]:tracking-tight [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        {children}
      </div>

      <footer
        className="mt-8 flex flex-wrap gap-x-5 gap-y-2 border-t border-[var(--line)] pt-4 text-sm font-bold"
        aria-label="정책 문서"
      >
        <a href="/privacy" className="inline-flex min-h-11 items-center underline">
          개인정보처리방침
        </a>
        <a href="/terms" className="inline-flex min-h-11 items-center underline">
          이용약관
        </a>
        <a href="/" className="inline-flex min-h-11 items-center underline">
          트래블모아 홈
        </a>
      </footer>
    </main>
  );
}
