import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mock Site Login",
  description: "셀프힐링 테스트용 목업 로그인 사이트",
};

export default function MockSiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">{children}</div>
  );
}
