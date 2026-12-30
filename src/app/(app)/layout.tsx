import { AppShell } from "@/components/app-shell";
import provider from "@/lib/provider";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const runs = await provider.getTestRuns();
  const latest = runs[0]
    ? {
        id: runs[0].id,
        status: runs[0].status,
        passedTests: runs[0].passedTests,
        totalTests: runs[0].totalTests,
        startedAt: runs[0].startedAt,
      }
    : null;

  return <AppShell latestRun={latest}>{children}</AppShell>;
}
