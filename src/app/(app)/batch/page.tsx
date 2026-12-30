import Link from "next/link";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import provider from "@/lib/provider";
import type { TestRun } from "@/lib/types";
import { formatShortDate, passRate, statusBg } from "@/lib/utils";

interface MatrixRow {
  key: string;
  printerModelId: string;
  simulatorId: string;
  printSystemType: string;
  cupsVersion: string;
  cupsFiltersVersion: string;
  testSuiteId: string;
  runCount: number;
  latestRun: TestRun;
  avgSsim: string;
  passPct: number;
}

export default async function BatchPage() {
  const runs = await provider.getTestRuns();

  const grouped = new Map<string, TestRun[]>();
  for (const run of runs) {
    const key = [
      run.config.printerModelId,
      run.config.simulatorId,
      run.config.printSystemType,
      run.config.cupsVersionId,
      run.config.cupsFiltersVersion ?? "unknown",
      run.config.testSuiteId,
    ].join("|");
    const bucket = grouped.get(key) ?? [];
    bucket.push(run);
    grouped.set(key, bucket);
  }

  const rows: MatrixRow[] = [...grouped.entries()].map(([key, bucket]) => {
    const latestRun = bucket[0];
    const ssimValues = latestRun.results
      .map((result) => result.metrics?.ssim)
      .filter((value): value is number => value !== undefined && value !== null);
    const avgSsim = ssimValues.length > 0
      ? (ssimValues.reduce((sum, value) => sum + value, 0) / ssimValues.length).toFixed(4)
      : "--";

    return {
      key,
      printerModelId: latestRun.config.printerModelId,
      simulatorId: latestRun.config.simulatorId,
      printSystemType: latestRun.config.printSystemType,
      cupsVersion: latestRun.config.cupsVersionId,
      cupsFiltersVersion: latestRun.config.cupsFiltersVersion ?? "unknown",
      testSuiteId: latestRun.config.testSuiteId,
      runCount: bucket.length,
      latestRun,
      avgSsim,
      passPct: passRate(latestRun.passedTests, latestRun.totalTests),
    };
  });

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto">
      <PageHeader
        title="Version Matrix"
        description="Latest results grouped by printer target, simulator, CUPS / cups-filters version, and suite"
      />

      {rows.length === 0 ? (
        <EmptyState
          title="No Matrix Data"
          description="Run at least one test suite to populate the version compatibility matrix."
        />
      ) : (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase bg-muted/50 text-muted-foreground border-b border-border">
                <tr>
                  <th className="px-4 py-3 font-medium">Target / Simulator</th>
                  <th className="px-4 py-3 font-medium">Backend</th>
                  <th className="px-4 py-3 font-medium">CUPS</th>
                  <th className="px-4 py-3 font-medium">cups-filters</th>
                  <th className="px-4 py-3 font-medium">Suite</th>
                  <th className="px-4 py-3 font-medium">Runs</th>
                  <th className="px-4 py-3 font-medium">Latest Result</th>
                  <th className="px-4 py-3 font-medium">Avg SSIM</th>
                  <th className="px-4 py-3 font-medium">Last Run</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => (
                  <tr key={row.key} className="hover:bg-muted/40">
                    <td className="px-4 py-3">
                      <div className="font-medium font-mono text-xs">{row.printerModelId}</div>
                      <div className="text-xs text-muted-foreground">{row.simulatorId}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className="bg-muted text-muted-foreground border-border text-[10px]">
                        {row.printSystemType}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{row.cupsVersion}</td>
                    <td className="px-4 py-3 font-mono text-xs">{row.cupsFiltersVersion}</td>
                    <td className="px-4 py-3 font-mono text-xs">{row.testSuiteId}</td>
                    <td className="px-4 py-3 tabular-nums">{row.runCount}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Badge className={`${statusBg(row.latestRun.status)} capitalize`}>
                          {row.latestRun.status}
                        </Badge>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {row.latestRun.passedTests}/{row.latestRun.totalTests} ({row.passPct}%)
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">{row.avgSsim}</td>
                    <td className="px-4 py-3 text-xs">
                      <Link href={`/runs/${row.latestRun.id}`} className="text-primary hover:underline font-mono">
                        {formatShortDate(row.latestRun.startedAt)}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
