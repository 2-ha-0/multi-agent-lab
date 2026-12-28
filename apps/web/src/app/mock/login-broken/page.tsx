import type { Metadata } from "next";
import { Suspense } from "react";
import {
  MockLoginFallback,
  MockLoginScreen,
} from "@/components/mock-login-screen";
import { MOCK_BROKEN_LOGIN_PATH } from "@/lib/mock-site";

export const metadata: Metadata = {
  title: "Mock Site Broken Login",
};

export default function MockBrokenLoginPage(
  props: PageProps<"/mock/login-broken">,
) {
  return (
    <Suspense fallback={<MockLoginFallback />}>
      <MockLoginScreen
        mode="broken"
        loginPath={MOCK_BROKEN_LOGIN_PATH}
        searchParams={props.searchParams}
      />
    </Suspense>
  );
}
