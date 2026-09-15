import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "PurwaSanket — Environmental Intelligence Platform",
  description:
    "Environmental multi-hazard early-warning command center for flood, fire, air quality, industrial and landslide monitoring (Smart India Hackathon)",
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
            <span className="label-mono">Environmental Intelligence Platform</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
