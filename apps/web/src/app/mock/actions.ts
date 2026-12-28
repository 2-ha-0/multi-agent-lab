"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  MOCK_LOGIN_PATH,
  MOCK_PASSWORD,
  MOCK_SESSION_COOKIE,
  MOCK_USERNAME,
  resolveMockLoginPath,
} from "@/lib/mock-site";

export async function loginMockSite(formData: FormData): Promise<void> {
  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  const loginPath = resolveMockLoginPath(String(formData.get("loginPath") ?? ""));

  if (username !== MOCK_USERNAME || password !== MOCK_PASSWORD) {
    redirect(`${loginPath}?error=1`);
  }

  const cookieStore = await cookies();
  cookieStore.set(MOCK_SESSION_COOKIE, "ok", {
    httpOnly: true,
    sameSite: "lax",
    path: "/mock",
  });

  redirect("/mock/home");
}

export async function logoutMockSite(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(MOCK_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/mock",
    maxAge: 0,
  });
  redirect(MOCK_LOGIN_PATH);
}
