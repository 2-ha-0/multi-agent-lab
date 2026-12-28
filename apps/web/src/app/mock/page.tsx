import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MOCK_SESSION_COOKIE } from "@/lib/mock-site";

export default function MockSiteIndexPage() {
  return (
    <Suspense fallback={<MockRedirectFallback />}>
      <MockSiteRedirect />
    </Suspense>
  );
}

async function MockSiteRedirect() {
  const cookieStore = await cookies();
  const loggedIn = cookieStore.get(MOCK_SESSION_COOKIE)?.value === "ok";
  redirect(loggedIn ? "/mock/home" : "/mock/login");
  return null;
}

function MockRedirectFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center text-sm text-slate-500">
      목업 사이트로 이동하는 중...
    </main>
  );
}
