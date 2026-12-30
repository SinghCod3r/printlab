import Link from "next/link";
import { ArrowRight, Info, XCircle } from "lucide-react";
import { RunTrendChart, type TrendPoint } from "@/components/run-trend-chart";
import { Badge, Card, PageHeader, StatCard } from "@/components/ui";
import provider from "@/lib/provider";
import { formatDate, formatDuration, formatShortDate, passRate, statusBg, verdictBg } from "@/lib/utils";

export default async function Dashboard() {
  const [runs, regressions, projects, simulators] = await Promise.all([
    provider.getTestRuns(),
    provider.getRegressions(),
    provider.getProjects(),
    provider.getSimulators(),
  ]);

  const flatResults = runs.flatMap((run) => run.results);
  const totalTests = flatResults.length;
  const passed = flatResults.filter((result) => result.verdict === "pass").length;
  const rate = passRate(passed, totalTests);
  const openRegressions = regressions.filter((reg) => reg.status === "open").length;

  const validSsim = flatResults
    .map((result) => result.metrics?.ssim)
    .filter((ssim): ssim is number => ssim !== undefined && ssim !== null);
  const avgSsim = validSsim.length > 0
    ? (validSsim.reduce((sum, value) => sum + value, 0) / validSsim.length).toFixed(4)
    : "--";

  const totalDuration = flatResults.reduce((sum, result) => sum + result.executionDuration, 0);
  const avgDuration = totalTests > 0 ? (totalDuration / totalTests).toFixed(2) : "0";

  const uniqueVersions = [...new Set(runs.map((run) => run.config.cupsVersionId))];
  const recentRuns = runs.slice(0, 5);
  const recentFailures = flatResults
    .filter((result) => result.verdict === "fail")
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    .slice(0, 5);

  const trendData: TrendPoint[] = [...runs]
    .reverse()
    .slice(-20)
    .map((run) => {
      const ssimValues = run.results
        .map((result) => result.metrics?.ssim)
        .filter((ssim): ssim is number => ssim !== undefined && ssim !== null);
      const runAvgSsim = ssimValues.length > 0
        ? Number((ssimValues.reduce((sum, value) => sum + value, 0) / ssimValues.length).toFixed(4))
        : null;
      return {
        runId: run.id,
        label: formatShortDate(run.startedAt),
        passRate: passRate(run.passedTests, run.totalTests),
        avgSsim: runAvgSsim,
        duration: run.duration ?? 0,
      };
    });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Dashboard"
        description="Automated cupsfilter regression history and OpenPrinting ecosystem overview"
        actions={
          <Link
            href="/runs/new"
            className="inline-flex items-center justify-center rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4 py-2 transition-colors"
          >
            Start New Run
          </Link>
        }
      />

      {runs.length > 0 && uniqueVersions.length === 1 && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
          <p>
            All {runs.length} recorded runs currently target a single distro CUPS version (
            <code className="font-mono">{uniqueVersions[0]}</code>). Adding an upstream CUPS 2.x/3.x build matrix
            and expanded test PDFs is required to catch cross-version regressions.
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link href="/tests" className="group">
          <StatCard
            className="transition-colors group-hover:border-primary/50"
            label="Pass Rate"
            value={`${rate}%`}
            detail={`${passed} / ${totalTests} cases passing`}
          />
        </Link>
        <Link href="/compare" className="group">
          <StatCard
            className="transition-colors group-hover:border-primary/50"
            label="Avg Image SSIM"
            value={avgSsim}
            detail={`Across ${runs.length} runs`}
          />
        </Link>
        <Link href="/runs" className="group">
          <StatCard
            className="transition-colors group-hover:border-primary/50"
            label="Avg Case Time"
            value={`${avgDuration}s`}
            detail="Per rendered document"
          />
        </Link>
        <Link href="/regressions" className="group">
          <StatCard
            className="transition-colors group-hover:border-red-300"
            label="Open Regressions"
            value={openRegressions}
            detail={openRegressions > 0 ? "Needs investigation" : "None detected"}
          />
        </Link>
      </div>

      <Card>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Pass Rate &amp; SSIM Trend</h2>
            <p className="text-xs text-muted-foreground">Last {trendData.length} runs (oldest to newest)</p>
          </div>
          <Link href="/compare" className="text-xs font-medium text-primary hover:underline">
            Compare runs
          </Link>
        </div>
        <RunTrendChart data={trendData} />
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold tracking-tight">Recent Test Runs</h2>
            <Link href="/runs" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="divide-y divide-border -mx-4 -mb-4 overflow-hidden">
            {recentRuns.map((run) => (
              <Link
                key={run.id}
                href={`/runs/${run.id}`}
                className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm font-mono">{run.id}</span>
                    <Badge className={statusBg(run.status)}>{run.status}</Badge>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {formatDate(run.startedAt)} · CUPS {run.config.cupsVersionId}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-right">
                  <div className="flex flex-col text-xs">
                    <span className="font-medium">
                      {run.passedTests} / {run.totalTests} passed
                    </span>
                    <span className="text-muted-foreground">
                      {run.duration !== null ? formatDuration(run.duration) : "--"}
                    </span>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </Link>
            ))}
            {recentRuns.length === 0 && (
              <div className="p-8 text-center text-sm text-muted-foreground">No recent runs</div>
            )}
          </div>
        </Card>

        <Card className="flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold tracking-tight">Recent Failures</h2>
          </div>
          <div className="divide-y divide-border -mx-4 -mb-4 overflow-hidden">
            {recentFailures.map((result) => (
              <Link
                key={result.id}
                href={`/runs/${result.runId}/tests/${result.testCaseId}`}
                className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <XCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium text-sm">{result.testCaseId}</span>
                    <span className="text-xs text-muted-foreground font-mono">{result.runId}</span>
                  </div>
                </div>
                <div className="text-right flex flex-col items-end gap-1">
                  <Badge className={verdictBg(result.verdict)}>{result.verdict}</Badge>
                  <span className="text-xs text-muted-foreground">{formatDate(result.timestamp)}</span>
                </div>
              </Link>
            ))}
            {recentFailures.length === 0 && (
              <div className="p-8 text-center text-sm text-muted-foreground">No failures recorded</div>
            )}
          </div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card>
          <h2 className="text-base font-semibold tracking-tight mb-4">Coverage Summary</h2>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Cataloged Projects</span>
              <span className="font-medium">{projects.length}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Configured Runners</span>
              <span className="font-medium">
                {simulators.filter((sim) => sim.status === "online").length} / {simulators.length}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Tracked Regressions</span>
              <span className="font-medium">{regressions.length}</span>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold tracking-tight">Configured Runners</h2>
            <Link href="/simulators" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {simulators.map((sim) => (
              <div
                key={sim.id}
                className="flex items-center justify-between p-3 rounded-md border border-border bg-muted/30"
              >
                <div className="flex flex-col">
                  <span className="text-sm font-medium line-clamp-1">{sim.name}</span>
                  <span className="text-xs text-muted-foreground">{sim.capabilities.join(", ")}</span>
                </div>
                <Badge className={statusBg(sim.status)}>{sim.status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
