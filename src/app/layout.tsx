import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://127.0.0.1:3000"),
  title: { default: "Novara — a daydream of planets", template: "%s · Novara" },
  applicationName: "Novara",
  description: "Novara is a student-builder network for finding collaborators, shipping small things, and proving individual contribution with evidence.",
  openGraph: { title: "Novara — a daydream of planets", description: "Find your people. Ship something real. Prove your individual contribution with evidence.", siteName: "Novara", type: "website" },
  twitter: { card: "summary_large_image", title: "Novara — a daydream of planets", description: "Find your people. Ship something real. Prove your individual contribution with evidence." },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f6efe7" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        <SiteHeader />
        <main id="main" className="min-h-[60vh]">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}