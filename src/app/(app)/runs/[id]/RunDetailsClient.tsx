"use client";

import Link from "next/link";
import { ArrowLeft, Cpu, FileText, LayoutTemplate, Printer, Settings } from "lucide-react";
import { Badge, Card, PageHeader, ProgressBar } from "@/components/ui";
import type { TestResult, TestRun } from "@/lib/types";
import { formatDate, formatDuration, statusBg } from "@/lib/utils";

export default function RunDetailsClient({
  initialRun,
  initialResults,
}: {
  initialRun: TestRun;
  initialResults: TestResult[];
  runId: string;
}) {
  const run = initialRun;
  const results = initialResults;

  const passed = results.filter((result) => result.verdict === "pass").length;
  const failed = results.filter((result) => result.verdict === "fail").length;
  const skipped = results.filter((result) => result.verdict === "skip").length;
  const total = results.length || run.totalTests || 1;
  const completed = passed + failed + skipped;
  const ssimValues = results
    .map((result) => result.metrics?.ssim)
    .filter((value): value is number => value !== undefined && value !== null);
  const avgSsim = ssimValues.length > 0
    ? (ssimValues.reduce((sum, value) => sum + value, 0) / ssimValues.length).toFixed(4)
    : "--";
  const avgDuration = results.length > 0
    ? (results.reduce((sum, result) => sum + result.executionDuration, 0) / results.length).toFixed(2)
    : "0";

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/runs"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          All test runs
        </Link>
        <Link href="/compare" className="text-sm font-medium text-primary hover:underline">
          Compare with another run
        </Link>
      </div>

      <PageHeader
        title={`Run ${run.id}`}
        description={`Started ${formatDate(run.startedAt)}`}
        actions={<Badge className={`${statusBg(run.status)} capitalize text-sm px-3 py-1`}>{run.status}</Badge>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 flex flex-col gap-6">
          <Card className="p-6 flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider">Duration</div>
                <div className="font-semibold text-lg tabular-nums">{formatDuration(run.duration ?? 0)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider">Avg SSIM</div>
                <div className="font-semibold text-lg text-primary tabular-nums">{avgSsim}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider">Passed</div>
                <div className="font-semibold text-lg text-emerald-600 tabular-nums">{passed}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider">Failed</div>
                <div className="font-semibold text-lg text-red-600 tabular-nums">{failed}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider">Avg Case</div>
                <div className="font-semibold text-lg tabular-nums">{avgDuration}s</div>
              </div>
            </div>
            <ProgressBar value={completed} max={total} />
          </Card>

          <h2 className="text-lg font-semibold">Test Cases ({results.length})</h2>
          <div className="flex flex-col gap-3">
            {results.map((result) => (
              <Link key={result.id} href={`/runs/${run.id}/tests/${result.testCaseId}`}>
                <Card className="p-4 hover:border-primary/40 hover:shadow-sm transition-all flex flex-col gap-3">
                  <div className="flex justify-between items-center gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2 bg-muted rounded-md shrink-0">
                        <LayoutTemplate className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-foreground">{result.testCaseId}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatDuration(result.executionDuration)}
                          {result.failureReasons && result.failureReasons.length > 0
                            ? ` · ${result.failureReasons[0]}`
                            : ""}
                        </div>
                      </div>
                    </div>
                    <Badge className={`${statusBg(result.verdict)} capitalize shrink-0`}>
                      {result.verdict}
                    </Badge>
                  </div>

                  {result.metrics && (
                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border text-sm">
                      <div className="flex flex-col">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">SSIM</span>
                        <span className={`font-medium font-mono tabular-nums ${result.metrics.ssim >= result.metrics.threshold ? "text-emerald-600" : "text-red-600"}`}>
                          {result.metrics.ssim.toFixed(4)}
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">PSNR</span>
                        <span className="font-medium font-mono tabular-nums">{result.metrics.psnr.toFixed(2)} dB</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Pixel Diff</span>
                        <span className="font-medium font-mono tabular-nums">
                          {result.metrics.pixelDifference} px ({result.metrics.affectedAreaPercent}%)
                        </span>
                      </div>
                    </div>
                  )}
                </Card>
              </Link>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <Card className="p-5 flex flex-col gap-3">
            <h3 className="font-semibold text-sm flex items-center gap-2 border-b border-border pb-2">
              <Settings className="h-4 w-4" /> Environment
            </h3>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground flex items-center gap-1.5"><Printer className="h-3.5 w-3.5" /> Model</dt>
                <dd className="font-medium font-mono text-xs text-right">{run.config.printerModelId}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground flex items-center gap-1.5"><Cpu className="h-3.5 w-3.5" /> CUPS</dt>
                <dd className="font-medium font-mono text-xs text-right">{run.config.cupsVersionId}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">cups-filters</dt>
                <dd className="font-medium font-mono text-xs text-right">{run.config.cupsFiltersVersion ?? "unknown"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Ghostscript</dt>
                <dd className="font-medium font-mono text-xs text-right">{run.config.ghostscriptVersion ?? "unknown"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Pipeline</dt>
                <dd className="font-medium capitalize text-xs text-right">{run.config.printSystemType.replace("-", " ")}</dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5 flex flex-col gap-3">
            <h3 className="font-semibold text-sm flex items-center gap-2 border-b border-border pb-2">
              <FileText className="h-4 w-4" /> Run Settings
            </h3>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Suite</dt>
                <dd className="font-medium font-mono text-xs">{run.config.testSuiteId}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Color</dt>
                <dd className="font-medium capitalize text-xs">{run.config.colorMode}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Duplex</dt>
                <dd className="font-medium capitalize text-xs">{run.config.duplexMode}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Resolution</dt>
                <dd className="font-medium text-xs">{run.config.dpi} DPI</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
