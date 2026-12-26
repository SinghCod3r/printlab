import { PageHeader, Card, Badge } from "@/components/ui";
import { formatDate, verdictBg } from "@/lib/utils";
import { TestRun, TestResult } from "@/lib/types";

export default function TestResultClient({ run, result }: { run: TestRun, result: TestResult }) {
  const metrics = result.metrics;
  const rows = [
    ["SSIM", metrics ? `${metrics.ssim.toFixed(4)} (minimum ${metrics.threshold})` : "Not measured"],
    ["PSNR", metrics ? `${metrics.psnr.toFixed(2)} dB` : "Not measured"],
    ["Changed pixels", metrics ? `${metrics.pixelDifference} (${metrics.affectedAreaPercent}%)` : "Not measured"],
    ["CUPS version", run.config.cupsVersionId],
    ["Execution time", `${result.executionDuration} s`],
  ];
  const images = [
    ["Baseline", result.expectedImageUrl],
    ["This run", result.actualImageUrl],
    ["Difference", result.differenceImageUrl],
  ].filter(([, url]) => url);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Test Result: ${result.testCaseId}`}
        description={`Run ID: ${run.id} | ${formatDate(result.timestamp)}`}
        actions={<Badge className={`${verdictBg(result.verdict)} capitalize px-3 py-1 text-sm`}>{result.verdict}</Badge>}
      />

      <Card className="p-6">
        <dl className="space-y-3 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 border-b pb-2 last:border-0">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-medium text-right">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {images.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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

      {result.logs && (
        <Card className="bg-zinc-950 text-zinc-300 border-zinc-800 p-4 font-mono text-xs whitespace-pre-wrap overflow-x-auto">
          {result.logs}
        </Card>
      )}
    </div>
  );
}
