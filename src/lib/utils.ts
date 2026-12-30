import { type ClassValue, clsx } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "--";
  if (seconds < 60) return `${Math.round(seconds * 100) / 100}s`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}m ${secs}s`;
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function passRate(passed: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((passed / total) * 1000) / 10;
}

export function formatDelta(value: number, decimals = 2, suffix = ""): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(decimals)}${suffix}`;
}

export function verdictBg(verdict: string): string {
  switch (verdict.toLowerCase()) {
    case "pass":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "fail":
      return "bg-red-50 text-red-700 border-red-200";
    case "warning":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "skip":
      return "bg-slate-50 text-slate-600 border-slate-200";
    case "running":
      return "bg-blue-50 text-blue-700 border-blue-200";
    default:
      return "bg-zinc-50 text-zinc-700 border-zinc-200";
  }
}

export function statusBg(status: string): string {
  switch (status.toLowerCase()) {
    case "completed":
    case "passed":
    case "pass":
    case "success":
    case "online":
    case "resolved":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "failed":
    case "fail":
    case "failure":
    case "offline":
    case "open":
      return "bg-red-50 text-red-700 border-red-200";
    case "action_required":
    case "investigating":
    case "warning":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "skip":
      return "bg-slate-50 text-slate-600 border-slate-200";
    case "running":
    case "preparing":
    case "printing":
    case "evaluating":
    case "in_progress":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "cancelled":
    case "wontfix":
    default:
      return "bg-zinc-50 text-zinc-700 border-zinc-200";
  }
}

export function classifyFailure(reasons: string[] | undefined): string {
  if (!reasons || reasons.length === 0) return "Assertion failure";
  const joined = reasons.join(" ").toLowerCase();
  if (joined.includes("cupsfilter failed") || joined.includes("no baseline")) return "Execution error";
  if (joined.includes("page count") || joined.includes("expected") && joined.includes("pages")) return "Page count mismatch";
  if (joined.includes("duplex") || joined.includes("tumble")) return "Duplex header mismatch";
  if (joined.includes("resolution")) return "Resolution mismatch";
  if (joined.includes("shape")) return "Dimensions mismatch";
  if (joined.includes("ssim") || joined.includes("pixels")) return "Visual regression";
  return "Assertion failure";
}
