"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangle,
  FolderOpen,
  GitBranch,
  GitCompareArrows,
  Layers,
  LayoutDashboard,
  Menu,
  Network,
  Play,
  Printer,
  TestTubes,
  X,
} from "lucide-react";
import { withBasePath } from "@/lib/config";
import { cn, formatShortDate } from "@/lib/utils";

export interface LatestRunSummary {
  id: string;
  status: string;
  passedTests: number;
  totalTests: number;
  startedAt: string;
}

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/runs/new", label: "New Test Run", icon: Play },
  { href: "/runs", label: "Test Runs", icon: GitBranch },
  { href: "/tests", label: "Test Suites", icon: TestTubes },
  { href: "/regressions", label: "Regressions", icon: AlertTriangle },
  { href: "/compare", label: "Compare", icon: GitCompareArrows },
  { href: "/batch", label: "Version Matrix", icon: Layers },
  { href: "/simulators", label: "Simulators", icon: Printer },
  { href: "/projects", label: "Projects", icon: FolderOpen },
  { href: "/architecture", label: "Architecture", icon: Network },
  { href: "/ci", label: "Upstream CI", icon: GitBranch },
];

export function AppShell({
  children,
  latestRun,
}: {
  children: React.ReactNode;
  latestRun: LatestRunSummary | null;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const badgeClass =
    latestRun?.status === "failed"
      ? "border-red-200 bg-red-50 text-red-700"
      : latestRun?.status === "passed"
        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
        : "border-border bg-muted text-muted-foreground";

  return (
    <div className="flex h-screen overflow-hidden">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-60 border-r border-border bg-card flex flex-col transition-transform duration-200 lg:static lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex items-center gap-2.5 px-4 py-4 border-b border-border">
          <img src={withBasePath("/logo.png")} alt="PrintLab" className="h-5 w-5 object-contain" />
          <Link href="/" className="font-semibold text-sm tracking-tight">
            PrintLab
          </Link>
        </div>
        <nav className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5" aria-label="Main navigation">
          {navItems.map((item) => {
            const isActive =
              item.href === "/runs"
                ? pathname === "/runs" || (pathname.startsWith("/runs/") && !pathname.startsWith("/runs/new"))
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-accent/10 text-accent"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
          OpenPrinting community tool
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/20 lg:hidden"
          onClick={() => setMobileOpen(false)}
          role="presentation"
        />
      )}

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-3 lg:px-6">
          <button
            className="lg:hidden p-1 rounded hover:bg-muted"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <div className="flex-1" />
          {latestRun ? (
            <Link
              href={`/runs/${latestRun.id}`}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-2.5 py-0.5 text-xs font-medium hover:opacity-90 transition-opacity",
                badgeClass
              )}
            >
              <span>
                Latest: {latestRun.passedTests}/{latestRun.totalTests} passed
              </span>
              <span className="opacity-75">{formatShortDate(latestRun.startedAt)}</span>
            </Link>
          ) : (
            <span className="text-xs text-muted-foreground">No runs recorded</span>
          )}
        </header>
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
