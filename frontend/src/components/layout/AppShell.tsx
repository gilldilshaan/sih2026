"use client";

import Link from "next/link";
import { useState } from "react";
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
  MagnifyingGlassIcon,
} from "@radix-ui/react-icons";

// Navigation items for sidebar
const SIDEBAR_NAV = [
  { href: "/", label: "Overview", icon: HomeIcon },
  { href: "/risk-map", label: "Risk Map", icon: GlobeIcon },
  { href: "/prediction", label: "AI Prediction", icon: MagicWandIcon },
  { href: "/analytics", label: "Analytics", icon: BarChartIcon },
  { href: "/alerts", label: "Alerts", icon: BellIcon },
  { href: "/edge-intelligence", label: "Edge Intelligence", icon: CubeIcon },
  { href: "/model-insights", label: "Model Insights", icon: MagicWandIcon },
  { href: "/architecture", label: "About", icon: InfoCircledIcon },
];

// Sidebar component
function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  return (
    <aside className={`sidebar ${collapsed ? "sidebar-collapsed" : ""}`}>
      <div className="sidebar-header">
        {!collapsed && (
          <div className="sidebar-logo">
            <div className="sidebar-logo-icon">PS</div>
            <div>
              <div className="sidebar-logo-name">PURWASANKET</div>
              <div className="sidebar-subtitle">Wildfire Intelligence Platform</div>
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
            return (
              <Link
                key={item.href}
                href={item.href}
                className="sidebar-nav-item"
              >
                <Icon className="sidebar-nav-item-icon text-muted" />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </div>
      </nav>
    </aside>
  );
}

// TopBar component
function TopBar() {
  return (
    <header className="top-bar">
      <div className="top-bar-left">
        <button className="lg:hidden p-2 rounded-md hover:bg-raised transition-colors">
          <div className="w-5 h-5 flex flex-col justify-center gap-1">
            <span className="w-full h-0.5 bg-foreground" />
            <span className="w-full h-0.5 bg-foreground" />
            <span className="w-full h-0.5 bg-foreground" />
          </div>
        </button>
        
        <div className="top-bar-search">
          <MagnifyingGlassIcon className="top-bar-search-icon" />
          <input
            type="text"
            placeholder="Search location, district, coordinates..."
            className="top-bar-search-input"
          />
        </div>
      </div>
      
      <div className="top-bar-right">
        <div className="system-status">
          <span className="system-status-dot" />
          <span className="system-status-text">SYSTEM OPERATIONAL</span>
        </div>
        <span className="system-time">Updated 2 min ago</span>
        <div className="notifications">
          <BellIcon className="w-5 h-5" />
          <span className="notifications-badge">3</span>
        </div>
        <div className="user-profile">OP</div>
      </div>
    </header>
  );
}

// Main AppShell component
export function AppShell({ children }: { children: React.ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <>
      {/* Sidebar - Desktop only for now */}
      <div className="hidden lg:block">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        />
      </div>
      
      {/* Main content area */}
      <div className={`flex-1 flex flex-col min-h-dvh ${sidebarCollapsed ? "main-content-sidebar-collapsed" : "main-content"}`}>
        {/* Top Bar */}
        <TopBar />
        
        {/* Page Content */}
        <main className="flex-1">{children}</main>
        
        {/* Footer */}
        <footer className="border-t border-border">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
            <span className="label-mono">PURWASANKET</span>
            <span className="label-mono">Wildfire Intelligence Platform</span>
          </div>
        </footer>
      </div>
    </>
  );
}
