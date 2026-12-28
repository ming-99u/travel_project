"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { loginUrlFor } from "@/lib/access";

/**
 * /app 영역 가드: 비로그인이면 원래 가려던 경로를 next로 보존해 /login으로 보낸다.
 * 서버 API도 401로 막으므로 이 가드는 UX용이다.
 */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || "/app";
  const [state, setState] = useState<"checking" | "ok">("checking");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        const data = (await res.json()) as { profile?: unknown };
        if (!alive) return;
        if (data.profile) setState("ok");
        else router.replace(loginUrlFor(pathname + window.location.search + window.location.hash));
      } catch {
        if (alive) router.replace(loginUrlFor(pathname + window.location.search + window.location.hash));
      }
    })();
    return () => {
      alive = false;
    };
  }, [pathname, router]);

  if (state !== "ok") {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-5 text-center">
        <p className="font-serif text-xl font-extrabold">트래블모아</p>
        <div className="skeleton mt-5 h-4 w-48" aria-hidden />
        <div className="skeleton mt-3 h-11 w-64 max-w-full" aria-hidden />
        <p className="mt-3 text-sm" style={{ color: "var(--muted)" }} role="status">
          로그인 상태를 확인하고 있어요…
        </p>
      </main>
    );
  }
  return <>{children}</>;
}
