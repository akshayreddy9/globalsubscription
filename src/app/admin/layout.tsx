import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin" },
  robots: { index: false, follow: false },
};

/* The admin area reads the session cookie on every request, so it never prerenders. */
export const instant = false;

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return <div className="admin-bg relative isolate flex min-h-dvh flex-1 flex-col">{children}</div>;
}
