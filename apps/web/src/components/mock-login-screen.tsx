import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { loginMockSite } from "@/app/mock/actions";
import {
  MOCK_PASSWORD,
  MOCK_SESSION_COOKIE,
  MOCK_SITE_CODE,
  MOCK_USERNAME,
  firstSearchParam,
  getLoginLocators,
  type MockLocatorMode,
} from "@/lib/mock-site";

export async function MockLoginScreen({
  mode,
  loginPath,
  searchParams,
}: {
  mode: MockLocatorMode;
  loginPath: string;
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const cookieStore = await cookies();
  if (cookieStore.get(MOCK_SESSION_COOKIE)?.value === "ok") {
    redirect("/mock/home");
  }

  const params = await searchParams;
  const locators = getLoginLocators(mode);
  const hasError = firstSearchParam(params.error) === "1";
  const broken = mode === "broken";

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-10">
      <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-medium text-slate-500">
          Mock Site · {MOCK_SITE_CODE}
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          {broken ? "깨진 로케이터 로그인" : "로그인"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {broken
            ? "기존 ID가 바뀐 로그인 화면입니다. label, placeholder, test id는 그대로 유지합니다."
            : "셀프힐링 테스트용 기본 로케이터 로그인 화면입니다."}
        </p>

        <form action={loginMockSite} className="mt-6 flex flex-col gap-4">
          <input type="hidden" name="loginPath" value={loginPath} />

          <div className="flex flex-col gap-2">
            <label htmlFor={locators.usernameId} className="text-sm font-medium">
              아이디
            </label>
            <input
              id={locators.usernameId}
              name="username"
              type="text"
              autoComplete="username"
              placeholder="아이디를 입력하세요"
              data-testid="login-username"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none ring-slate-400 focus:ring-2"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor={locators.passwordId} className="text-sm font-medium">
              비밀번호
            </label>
            <input
              id={locators.passwordId}
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="비밀번호를 입력하세요"
              data-testid="login-password"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none ring-slate-400 focus:ring-2"
            />
          </div>

          {hasError ? (
            <p id="login-error" role="alert" className="text-sm text-red-600">
              로그인에 실패했습니다.
            </p>
          ) : null}

          <button
            id={locators.submitId}
            type="submit"
            data-testid="login-submit"
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            로그인
          </button>
        </form>

        <div className="mt-6 rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-600">
          <p>
            테스트 계정: <span className="font-medium">{MOCK_USERNAME}</span> /{" "}
            <span className="font-medium">{MOCK_PASSWORD}</span>
          </p>
          <p className="mt-2">
            현재 로케이터:{" "}
            <span className="font-medium">
              {broken ? "깨진 ID" : "기본 ID"}
            </span>
          </p>
          <p className="mt-1">
            #{locators.usernameId}, #{locators.passwordId}, #{locators.submitId}
          </p>
        </div>
      </section>
    </main>
  );
}

export function MockLoginFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center text-sm text-slate-500">
      로그인 화면을 불러오는 중...
    </main>
  );
}
