import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "PurwaSanket — Wildfire Intelligence Platform",
  description:
    "AI-powered wildfire intelligence and early-risk assessment platform for Smart India Hackathon",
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
      <body className="min-h-dvh flex">
        <AppShell>{children}</AppShell>
        
        {/* Footer - moved inside AppShell for proper layout */}
        <footer className="hidden">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
            <span className="label-mono">PURWASANKET</span>
            <span className="label-mono">Wildfire Intelligence Platform</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
