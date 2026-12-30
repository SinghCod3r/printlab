"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import type { TestResult, TestRun } from "@/lib/types";
import { formatDate, formatDelta, formatDuration, passRate, verdictBg } from "@/lib/utils";

interface CaseComparison {
  testCaseId: string;
  baseline?: TestResult;
  target?: TestResult;
  verdictChange: "regression" | "improvement" | "unchanged" | "added" | "removed";
  ssimDelta: number | null;
  psnrDelta: number | null;
}

function classifyChange(baseline?: TestResult, target?: TestResult): CaseComparison["verdictChange"] {
  if (!baseline && target) return "added";
  if (baseline && !target) return "removed";
  if (!baseline || !target) return "unchanged";
  const passA = baseline.verdict === "pass";
  const passB = target.verdict === "pass";
  if (passA && !passB) return "regression";
  if (!passA && passB) return "improvement";
  return "unchanged";
}

const CHANGE_BADGE: Record<CaseComparison["verdictChange"], string> = {
  regression: "bg-red-50 text-red-700 border-red-200",
  improvement: "bg-emerald-50 text-emerald-700 border-emerald-200",
  unchanged: "bg-zinc-50 text-zinc-600 border-zinc-200",
  added: "bg-blue-50 text-blue-700 border-blue-200",
  removed: "bg-amber-50 text-amber-700 border-amber-200",
};

export function CompareClient({ runs }: { runs: TestRun[] }) {
  const [targetId, setTargetId] = useState(runs[0]?.id ?? "");
  const [baselineId, setBaselineId] = useState(runs[1]?.id ?? runs[0]?.id ?? "");

  const baselineRun = useMemo(() => runs.find((run) => run.id === baselineId), [runs, baselineId]);
  const targetRun = useMemo(() => runs.find((run) => run.id === targetId), [runs, targetId]);

  const rows = useMemo<CaseComparison[]>(() => {
    if (!baselineRun || !targetRun) return [];
    const baseMap = new Map(baselineRun.results.map((result) => [result.testCaseId, result]));
    const targetMap = new Map(targetRun.results.map((result) => [result.testCaseId, result]));
    const ids = [...new Set([...baseMap.keys(), ...targetMap.keys()])].sort();

    return ids.map((testCaseId) => {
      const baseline = baseMap.get(testCaseId);
      const target = targetMap.get(testCaseId);
      const ssimDelta =
        baseline?.metrics && target?.metrics
          ? target.metrics.ssim - baseline.metrics.ssim
          : null;
      const psnrDelta =
        baseline?.metrics && target?.metrics
          ? target.metrics.psnr - baseline.metrics.psnr
          : null;
      return {
        testCaseId,
        baseline,
        target,
        verdictChange: classifyChange(baseline, target),
        ssimDelta,
        psnrDelta,
      };
    });
  }, [baselineRun, targetRun]);

  if (runs.length < 2) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <PageHeader title="Compare Runs" description="Select two runs to inspect verdict and metric deltas" />
        <EmptyState
          title="Not Enough Data"
          description="At least two recorded test runs are required to perform a comparison."
        />
      </div>
    );
  }

  const baseRate = baselineRun ? passRate(baselineRun.passedTests, baselineRun.totalTests) : 0;
  const targetRate = targetRun ? passRate(targetRun.passedTests, targetRun.totalTests) : 0;
  const rateDelta = targetRate - baseRate;
  const durationDelta = (targetRun?.duration ?? 0) - (baselineRun?.duration ?? 0);
  const regressions = rows.filter((row) => row.verdictChange === "regression").length;
  const improvements = rows.filter((row) => row.verdictChange === "improvement").length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Compare Runs"
        description="Inspect pass-rate, SSIM, PSNR, and verdict changes between any two runs"
      />

      <Card className="grid sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="baseline-run" className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Baseline Run (A)
          </label>
          <select
            id="baseline-run"
            value={baselineId}
            onChange={(event) => setBaselineId(event.target.value)}
            className="h-9 rounded-md border border-input bg-card px-3 text-sm"
          >
            {runs.map((run) => (
              <option key={run.id} value={run.id}>
                {run.id} — CUPS {run.config.cupsVersionId} ({run.passedTests}/{run.totalTests})
              </option>
            ))}
          </select>
          {baselineRun && (
            <span className="text-xs text-muted-foreground">{formatDate(baselineRun.startedAt)}</span>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="target-run" className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Target Run (B)
          </label>
          <select
            id="target-run"
            value={targetId}
            onChange={(event) => setTargetId(event.target.value)}
            className="h-9 rounded-md border border-input bg-card px-3 text-sm"
          >
            {runs.map((run) => (
              <option key={run.id} value={run.id}>
                {run.id} — CUPS {run.config.cupsVersionId} ({run.passedTests}/{run.totalTests})
              </option>
            ))}
          </select>
          {targetRun && (
            <span className="text-xs text-muted-foreground">{formatDate(targetRun.startedAt)}</span>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Pass Rate Delta</p>
          <p className={`mt-1 text-2xl font-semibold tabular-nums ${rateDelta < 0 ? "text-red-600" : rateDelta > 0 ? "text-emerald-600" : ""}`}>
            {formatDelta(rateDelta, 1, "%")}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{baseRate}% → {targetRate}%</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">New Regressions</p>
          <p className={`mt-1 text-2xl font-semibold tabular-nums ${regressions > 0 ? "text-red-600" : ""}`}>
            {regressions}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">Passed in A, failed in B</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Improvements</p>
          <p className={`mt-1 text-2xl font-semibold tabular-nums ${improvements > 0 ? "text-emerald-600" : ""}`}>
            {improvements}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">Failed in A, passed in B</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Duration Delta</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{formatDelta(durationDelta, 2, "s")}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {formatDuration(baselineRun?.duration ?? 0)} → {formatDuration(targetRun?.duration ?? 0)}
          </p>
        </Card>
      </div>

      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b border-border">
              <tr>
                <th className="px-4 py-3 font-medium">Test Case</th>
                <th className="px-4 py-3 font-medium">Status Change</th>
                <th className="px-4 py-3 font-medium">Baseline (A)</th>
                <th className="px-4 py-3 font-medium">Target (B)</th>
                <th className="px-4 py-3 font-medium">SSIM Delta</th>
                <th className="px-4 py-3 font-medium">PSNR Delta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={row.testCaseId} className="hover:bg-muted/40">
                  <td className="px-4 py-3 font-medium">
                    {targetRun && row.target ? (
                      <Link
                        href={`/runs/${targetRun.id}/tests/${row.testCaseId}`}
                        className="text-primary hover:underline"
                      >
                        {row.testCaseId}
                      </Link>
                    ) : (
                      row.testCaseId
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge className={`${CHANGE_BADGE[row.verdictChange]} capitalize`}>
                      {row.verdictChange}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    {row.baseline ? (
                      <div className="flex items-center gap-2">
                        <Badge className={`${verdictBg(row.baseline.verdict)} capitalize`}>
                          {row.baseline.verdict}
                        </Badge>
                        <span className="font-mono text-xs text-muted-foreground">
                          {row.baseline.metrics ? row.baseline.metrics.ssim.toFixed(4) : "--"}
                        </span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-xs">Not run</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {row.target ? (
                      <div className="flex items-center gap-2">
                        <Badge className={`${verdictBg(row.target.verdict)} capitalize`}>
                          {row.target.verdict}
                        </Badge>
                        <span className="font-mono text-xs text-muted-foreground">
                          {row.target.metrics ? row.target.metrics.ssim.toFixed(4) : "--"}
                        </span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-xs">Not run</span>
                    )}
                  </td>
                  <td className={`px-4 py-3 font-mono text-xs tabular-nums ${row.ssimDelta !== null && row.ssimDelta < 0 ? "text-red-600" : row.ssimDelta !== null && row.ssimDelta > 0 ? "text-emerald-600" : "text-muted-foreground"}`}>
                    {row.ssimDelta !== null ? formatDelta(row.ssimDelta, 4) : "--"}
                  </td>
                  <td className={`px-4 py-3 font-mono text-xs tabular-nums ${row.psnrDelta !== null && row.psnrDelta < 0 ? "text-red-600" : row.psnrDelta !== null && row.psnrDelta > 0 ? "text-emerald-600" : "text-muted-foreground"}`}>
                    {row.psnrDelta !== null ? formatDelta(row.psnrDelta, 2, " dB") : "--"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
