import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import Link from "next/link";
import { NavLinks } from "@/components/ui/NavLinks";
import "./globals.css";

export const metadata: Metadata = {
  title: "SentinelGrid — Environmental Intelligence Network",
  description:
    "Field nodes for flood, fire and air-quality hazards, scored in real time with recommended actions for operators.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} antialiased`}
    >
      <body className="min-h-dvh flex flex-col">
        <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
          <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-primary opacity-50 animate-ping" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
              </span>
              <span className="font-semibold tracking-tight">SentinelGrid</span>
              <span className="hidden h-4 w-px bg-border md:block" />
              <span className="hidden text-xs text-muted md:block">
                Jharkhand Environmental Intelligence Network
              </span>
              <span className="chip border-ok/40 text-ok">Pilot</span>
            </Link>
            <NavLinks />
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-border">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
            <span className="label-mono">SentinelGrid</span>
            <span className="label-mono">Environmental Intelligence Network</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
