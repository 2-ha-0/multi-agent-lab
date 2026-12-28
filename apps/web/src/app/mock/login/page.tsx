import type { Metadata } from "next";
import { Suspense } from "react";
import {
  MockLoginFallback,
  MockLoginScreen,
} from "@/components/mock-login-screen";
import { MOCK_LOGIN_PATH } from "@/lib/mock-site";

export const metadata: Metadata = {
  title: "Mock Site Login",
};

export default function MockLoginPage(props: PageProps<"/mock/login">) {
  return (
    <Suspense fallback={<MockLoginFallback />}>
      <MockLoginScreen
        mode="stable"
        loginPath={MOCK_LOGIN_PATH}
        searchParams={props.searchParams}
      />
    </Suspense>
  );
}
