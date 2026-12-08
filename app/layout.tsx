import type { Metadata } from "next";
// Fonts are bundled from npm, so the build never depends on Google Fonts.
import "@fontsource-variable/inter";
import "@fontsource/space-grotesk/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "TrustVault",
  description: "Share confidential documents with exactly the right people.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-slate-100 text-gray-900">{children}</body>
    </html>
  );
}
