import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { logoutMockSite } from "@/app/mock/actions";
import { MOCK_SESSION_COOKIE, MOCK_USERNAME } from "@/lib/mock-site";

export const metadata: Metadata = {
  title: "Mock Site Home",
};

export default function MockHomePage() {
  return (
    <Suspense fallback={<HomeFallback />}>
      <MockHomeContent />
    </Suspense>
  );
}

async function MockHomeContent() {
  const cookieStore = await cookies();
  if (cookieStore.get(MOCK_SESSION_COOKIE)?.value !== "ok") {
    redirect("/mock/login");
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-6 py-10">
      <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-medium text-slate-500">Mock Site · MOCK</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">메인</h1>
        <p id="login-success" className="mt-3 text-sm leading-6 text-slate-600">
          {MOCK_USERNAME} 계정으로 로그인했습니다. 셀프힐링 테스트에서 로그인
          성공 여부를 이 화면으로 확인하면 됩니다.
        </p>
        <form action={logoutMockSite} className="mt-6">
          <button
            id="logout-button"
            type="submit"
            data-testid="logout-submit"
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50"
          >
            로그아웃
          </button>
        </form>
      </section>
    </main>
  );
}

function HomeFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center text-sm text-slate-500">
      메인 화면을 불러오는 중...
    </main>
  );
}
