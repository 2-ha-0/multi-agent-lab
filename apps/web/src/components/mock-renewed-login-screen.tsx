import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { loginMockSite } from "@/app/mock/actions";
import {
  MOCK_PASSWORD,
  MOCK_RENEWED_LOGIN_PATH,
  MOCK_SESSION_COOKIE,
  MOCK_USERNAME,
  firstSearchParam,
} from "@/lib/mock-site";

export async function MockRenewedLoginScreen({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const cookieStore = await cookies();
  if (cookieStore.get(MOCK_SESSION_COOKIE)?.value === "ok") {
    redirect("/mock/home");
  }

  const params = await searchParams;
  const hasError = firstSearchParam(params.error) === "1";

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_0.9fr]">
      <section className="flex flex-col justify-between bg-emerald-950 px-8 py-10 text-emerald-50">
        <div>
          <p className="text-xs font-semibold tracking-[0.24em] text-emerald-300">
            NEXUS PORTAL
          </p>
          <h1 className="mt-6 max-w-md text-4xl font-semibold tracking-tight">
            업무 포털이 새로워졌습니다
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-emerald-100/80">
            리뉴얼된 로그인 화면입니다. 기존 ID, 라벨, 버튼 문구가 바뀌었고
            레이아웃도 좌우 분할 구조로 변경했습니다.
          </p>
        </div>
        <p className="text-xs text-emerald-200/70">
          테스트 계정 {MOCK_USERNAME} / {MOCK_PASSWORD}
        </p>
      </section>

      <section className="flex items-center bg-stone-50 px-6 py-10">
        <div className="mx-auto w-full max-w-sm">
          <p className="text-sm font-medium text-emerald-800">계정 접속</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900">
            다시 오신 것을 환영합니다
          </h2>

          <form action={loginMockSite} className="mt-8 flex flex-col gap-5">
            <input
              type="hidden"
              name="loginPath"
              value={MOCK_RENEWED_LOGIN_PATH}
            />

            <div className="flex flex-col gap-2">
              <label
                htmlFor="account-email"
                className="text-xs font-semibold uppercase tracking-wide text-stone-500"
              >
                이메일
              </label>
              <input
                id="account-email"
                name="username"
                type="text"
                autoComplete="username"
                placeholder="이메일을 입력하세요"
                aria-label="이메일"
                data-testid="renewed-account"
                className="rounded-none border-0 border-b border-stone-300 bg-transparent px-0 py-2 text-sm outline-none focus:border-emerald-700"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="account-secret"
                className="text-xs font-semibold uppercase tracking-wide text-stone-500"
              >
                패스워드
              </label>
              <input
                id="account-secret"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="패스워드를 입력하세요"
                aria-label="패스워드"
                data-testid="renewed-secret"
                className="rounded-none border-0 border-b border-stone-300 bg-transparent px-0 py-2 text-sm outline-none focus:border-emerald-700"
              />
            </div>

            <label className="flex items-center gap-2 text-sm text-stone-600">
              <input
                id="keep-signed-in"
                name="keepSignedIn"
                type="checkbox"
                className="size-4 rounded border-stone-300"
              />
              로그인 상태 유지
            </label>

            {hasError ? (
              <p
                id="auth-failure"
                role="alert"
                className="text-sm text-red-600"
              >
                계정 정보를 다시 확인해 주세요.
              </p>
            ) : null}

            <button
              id="enter-portal"
              type="submit"
              data-testid="renewed-enter"
              className="mt-2 rounded-full bg-emerald-800 px-4 py-3 text-sm font-medium text-white hover:bg-emerald-700"
            >
              접속하기
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
