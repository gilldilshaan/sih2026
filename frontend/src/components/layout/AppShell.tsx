"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  HomeIcon,
  GlobeIcon,
  MagicWandIcon,
  BarChartIcon,
  BellIcon,
  CubeIcon,
  InfoCircledIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@radix-ui/react-icons";
import { fetchHealth } from "@/lib/api/overview";

// Navigation items for sidebar
const SIDEBAR_NAV = [
  { href: "/", label: "Overview", icon: HomeIcon },
  { href: "/risk-map", label: "Risk Map", icon: GlobeIcon },
  { href: "/prediction", label: "AI Prediction", icon: MagicWandIcon },
  { href: "/analytics", label: "Analytics", icon: BarChartIcon },
  { href: "/edge-intelligence", label: "Edge Intelligence", icon: CubeIcon },
  { href: "/model-insights", label: "Model Insights", icon: MagicWandIcon },
  { href: "/architecture", label: "About", icon: InfoCircledIcon },
];

// Sidebar component
function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const pathname = usePathname();

  return (
    <aside className={`sidebar ${collapsed ? "sidebar-collapsed" : ""}`}>
      <div className="sidebar-header">
        {!collapsed && (
          <div className="sidebar-logo">
            <div className="sidebar-logo-icon">PS</div>
            <div>
              <div className="sidebar-logo-name">PURWASANKET</div>
              <div className="sidebar-subtitle">Environmental Intelligence</div>
            </div>
          </div>
        )}
        <button
          onClick={onToggle}
          className="p-2 rounded-md hover:bg-raised transition-colors"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRightIcon className="w-5 h-5 text-muted" />
          ) : (
            <ChevronLeftIcon className="w-5 h-5 text-muted" />
          )}
        </button>
      </div>

      <nav className="sidebar-nav">
        <div className="sidebar-nav-group">
          {SIDEBAR_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`sidebar-nav-item ${active ? "sidebar-nav-item-active" : ""}`}
              >
                <Icon className="sidebar-nav-item-icon text-muted" />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="sidebar-footer px-4 pb-4">
        <div className="rounded-lg border border-border bg-elevated-surface/50 p-3">
          <div className="label-mono">PILOT</div>
          <div className="mt-1 text-xs text-muted">Jharkhand · Subarnarekha Basin</div>
        </div>
      </div>
    </aside>
  );
}

// TopBar component — shows live backend health, no fabricated time or alerts.
function TopBar() {
  const [status, setStatus] = useState<{
    state: "loading" | "online" | "offline";
    version?: string;
  }>({ state: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetchHealth()
      .then((h) => {
        if (!cancelled) setStatus({ state: "online", version: h.model_version });
      })
      .catch(() => {
        if (!cancelled) setStatus({ state: "offline" });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <header className="top-bar">
      <div className="top-bar-left">
        <div className="top-bar-brand">
          <div className="sidebar-logo-icon">PS</div>
          <div>
            <div className="top-bar-brand-name">PURWASANKET</div>
            <div className="top-bar-brand-subtitle">
              Environmental Multi-Hazard Early-Warning Command Center
            </div>
          </div>
        </div>
      </div>

      <div className="top-bar-right">
        <div className={`system-status ${status.state === "offline" ? "border-crit/40" : ""}`}>
          <span
            className={`system-status-dot ${status.state === "offline" ? "offline" : ""}`}
          />
          <span
            className={`system-status-text ${
              status.state === "offline" ? "text-crit" : ""
            }`}
          >
            {status.state === "loading"
              ? "CHECKING BACKEND…"
              : status.state === "online"
                ? "SYSTEM OPERATIONAL"
                : "BACKEND OFFLINE"}
          </span>
        </div>
        {status.state === "online" && status.version && (
          <span className="chip text-faint border-border">{status.version}</span>
        )}
        <Link href="/edge-intelligence" className="notifications">
          <BellIcon className="w-5 h-5" />
        </Link>
      </div>
    </header>
  );
}

// Main AppShell component
export function AppShell({ children }: { children: React.ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <>
      <div className="hidden lg:block">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        />
      </div>

      <div
        className={`flex-1 flex flex-col min-h-dvh ${
          sidebarCollapsed ? "main-content-sidebar-collapsed" : "main-content"
        }`}
      >
        <TopBar />

        <main className="flex-1">{children}</main>

        <footer className="border-t border-border">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
            <span className="label-mono">PURWASANKET</span>
            <span className="label-mono">Environmental Intelligence Platform</span>
          </div>
        </footer>
      </div>
    </>
  );
}