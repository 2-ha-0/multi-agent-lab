import type { Metadata } from "next";
import { Suspense } from "react";
import { MockLoginFallback } from "@/components/mock-login-screen";
import { MockRenewedLoginScreen } from "@/components/mock-renewed-login-screen";

export const metadata: Metadata = {
  title: "Mock Site Renewed Login",
};

export default function MockRenewedLoginPage(
  props: PageProps<"/mock/login-renewed">,
) {
  return (
    <Suspense fallback={<MockLoginFallback />}>
      <MockRenewedLoginScreen searchParams={props.searchParams} />
    </Suspense>
  );
}
