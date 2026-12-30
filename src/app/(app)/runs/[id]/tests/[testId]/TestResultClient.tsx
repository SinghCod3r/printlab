"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Badge, Card, PageHeader } from "@/components/ui";
import { REPO_URL } from "@/lib/config";
import type { TestResult, TestRun } from "@/lib/types";
import { classifyFailure, formatDate, verdictBg } from "@/lib/utils";

type ViewMode = "side-by-side" | "slider" | "diff";

export default function TestResultClient({ run, result }: { run: TestRun; result: TestResult }) {
  const hasDiff = Boolean(result.differenceImageUrl);
  const hasPair = Boolean(result.expectedImageUrl && result.actualImageUrl);
  const [viewMode, setViewMode] = useState<ViewMode>("side-by-side");
  const [sliderPosition, setSliderPosition] = useState(50);

  const metrics = result.metrics;
  const rows: [string, string][] = [
    ["SSIM", metrics ? `${metrics.ssim.toFixed(4)} (minimum ${metrics.threshold})` : "Not measured"],
    ["PSNR", metrics ? `${metrics.psnr.toFixed(2)} dB` : "Not measured"],
    ["Changed pixels", metrics ? `${metrics.pixelDifference} (${metrics.affectedAreaPercent}% worst page)` : "Not measured"],
    ["CUPS version", run.config.cupsVersionId],
    ["cups-filters version", run.config.cupsFiltersVersion ?? "unknown"],
    ["Ghostscript version", run.config.ghostscriptVersion ?? "unknown"],
    ["Execution time", `${result.executionDuration} s`],
  ];

  const issueTitle = `[Regression] ${result.testCaseId} failed in ${run.id}`;
  const issueBody = [
    `Run: \`${run.id}\``,
    `Test case: \`${result.testCaseId}\``,
    `CUPS: \`${run.config.cupsVersionId}\` | cups-filters: \`${run.config.cupsFiltersVersion ?? "unknown"}\` | Ghostscript: \`${run.config.ghostscriptVersion ?? "unknown"}\``,
    metrics ? `SSIM: ${metrics.ssim.toFixed(4)} (min ${metrics.threshold}), PSNR: ${metrics.psnr.toFixed(2)} dB, Changed: ${metrics.pixelDifference} px (${metrics.affectedAreaPercent}%)` : "Metrics: Not measured",
    "",
    result.failureReasons?.length ? `Reasons:\n${result.failureReasons.map((reason) => `- ${reason}`).join("\n")}` : "",
    "",
    result.logs ? `\`\`\`text\n${result.logs}\n\`\`\`` : "",
  ].filter(Boolean).join("\n");
  const issueUrl = `${REPO_URL}/issues/new?title=${encodeURIComponent(issueTitle)}&body=${encodeURIComponent(issueBody)}`;

  const images = [
    ["Baseline", result.expectedImageUrl],
    ["This run", result.actualImageUrl],
    ["Difference", result.differenceImageUrl],
  ].filter(([, url]) => Boolean(url));

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between gap-4">
        <Link
          href={`/runs/${run.id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {run.id}
        </Link>
        {result.verdict === "fail" && (
          <a
            href={issueUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors"
          >
            Report Regression
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      <PageHeader
        title={`Test Result: ${result.testCaseId}`}
        description={`Run ${run.id} · ${formatDate(result.timestamp)}`}
        actions={
          <div className="flex items-center gap-2">
            {result.verdict === "fail" && (
              <Badge className="bg-amber-50 text-amber-800 border-amber-200">
                {classifyFailure(result.failureReasons)}
              </Badge>
            )}
            <Badge className={`${verdictBg(result.verdict)} capitalize px-3 py-1 text-sm`}>
              {result.verdict}
            </Badge>
          </div>
        }
      />

      {result.failureReasons && result.failureReasons.length > 0 && (
        <Card className="border-red-200 bg-red-50/70">
          <h2 className="text-sm font-semibold text-red-900 mb-2">Failure Summary</h2>
          <ul className="list-disc pl-5 text-sm text-red-800 space-y-1">
            {result.failureReasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="p-6">
        <dl className="space-y-2.5 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 border-b border-border pb-2 last:border-0 last:pb-0">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-medium font-mono text-xs sm:text-sm text-right">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {result.pages && result.pages.length > 1 && (
        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <h2 className="text-sm font-semibold">Per-Page Metrics</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b border-border">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Page</th>
                  <th className="px-4 py-2.5 font-medium">SSIM</th>
                  <th className="px-4 py-2.5 font-medium">PSNR</th>
                  <th className="px-4 py-2.5 font-medium">Changed Pixels</th>
                  <th className="px-4 py-2.5 font-medium">Affected Area</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono text-xs">
                {result.pages.map((page) => (
                  <tr key={page.page}>
                    <td className="px-4 py-2.5">Page {page.page}</td>
                    <td className="px-4 py-2.5">{page.ssim.toFixed(4)}</td>
                    <td className="px-4 py-2.5">{page.psnr.toFixed(2)} dB</td>
                    <td className="px-4 py-2.5">{page.pixelDifference}</td>
                    <td className="px-4 py-2.5">{page.affectedAreaPercent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {images.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Visual Comparison</h2>
            <div className="inline-flex rounded-md border border-border bg-card p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("side-by-side")}
                className={`px-3 py-1 rounded ${viewMode === "side-by-side" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                Side-by-side
              </button>
              {hasPair && (
                <button
                  type="button"
                  onClick={() => setViewMode("slider")}
                  className={`px-3 py-1 rounded ${viewMode === "slider" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  Overlay slider
                </button>
              )}
              {hasDiff && (
                <button
                  type="button"
                  onClick={() => setViewMode("diff")}
                  className={`px-3 py-1 rounded ${viewMode === "diff" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  Diff heatmap
                </button>
              )}
            </div>
          </div>

          {viewMode === "side-by-side" && (
            <div className={`grid grid-cols-1 gap-4 ${images.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
              {images.map(([label, url]) => (
                <Card key={label} className="p-3">
                  <h3 className="text-sm font-semibold mb-2">{label}</h3>
                  <a href={url} target="_blank" rel="noreferrer">
                    <img src={url} alt={`${label} for ${result.testCaseId}`} className="w-full border border-border bg-white" />
                  </a>
                </Card>
              ))}
            </div>
          )}

          {viewMode === "slider" && hasPair && (
            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Baseline (left)</span>
                <span className="font-mono">{sliderPosition}%</span>
                <span>This run (right)</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={sliderPosition}
                onChange={(event) => setSliderPosition(Number(event.target.value))}
                className="w-full accent-primary"
                aria-label="Comparison slider"
              />
              <div className="relative overflow-hidden border border-border bg-white max-w-2xl mx-auto">
                <img src={result.actualImageUrl} alt={`Actual output for ${result.testCaseId}`} className="w-full block" />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
                >
                  <img src={result.expectedImageUrl} alt={`Baseline output for ${result.testCaseId}`} className="w-full block" />
                </div>
                <div
                  className="absolute inset-y-0 w-0.5 bg-primary pointer-events-none"
                  style={{ left: `${sliderPosition}%` }}
                />
              </div>
            </Card>
          )}

          {viewMode === "diff" && hasDiff && (
            <Card className="p-4">
              <p className="text-xs text-muted-foreground mb-3">
                Red pixels exceed tolerance; yellow pixels shifted slightly below tolerance; gray shows baseline context.
              </p>
              <a href={result.differenceImageUrl} target="_blank" rel="noreferrer" className="block max-w-3xl mx-auto">
                <img src={result.differenceImageUrl} alt={`Diff heatmap for ${result.testCaseId}`} className="w-full border border-border bg-white" />
              </a>
            </Card>
          )}
        </section>
      )}

      {result.logs && (
        <section className="space-y-2">
          <h2 className="text-base font-semibold">Runner Log</h2>
          <Card className="bg-zinc-950 text-zinc-200 border-zinc-800 p-4 font-mono text-xs whitespace-pre-wrap overflow-x-auto">
            {result.logs}
          </Card>
        </section>
      )}
    </div>
  );
}
