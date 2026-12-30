import Link from "next/link";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import provider from "@/lib/provider";
import { statusBg } from "@/lib/utils";

function formatMetric(value: number | null): string {
  return value === null ? "n/a" : value.toFixed(4);
}

export default async function RegressionsPage() {
  const regressions = await provider.getRegressions();

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Regressions"
        description="Test cases that passed on an earlier run and later failed on the same target"
      />
      {regressions.length === 0 ? (
        <Card>
          <EmptyState
            title="No Regressions Recorded"
            description="A regression entry is created automatically whenever a previously passing test case fails in a subsequent run."
          />
        </Card>
      ) : (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b border-border">
                <tr>
                  <th className="px-4 py-3 font-medium">Test Case</th>
                  <th className="px-4 py-3 font-medium">Target</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">First Good</th>
                  <th className="px-4 py-3 font-medium">First Bad</th>
                  <th className="px-4 py-3 font-medium">SSIM</th>
                  <th className="px-4 py-3 font-medium">Suspected Component</th>
                  <th className="px-4 py-3 font-medium">Repo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {regressions.map((regression) => (
                  <tr key={regression.id} className="hover:bg-muted/40">
                    <td className="px-4 py-3 font-medium">
                      <Link
                        href={`/runs/${regression.firstBadRunId}/tests/${regression.testCaseId}`}
                        className="text-primary hover:underline"
                      >
                        {regression.testCaseId}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{regression.printerModelId}</td>
                    <td className="px-4 py-3">
                      <Badge className={`${statusBg(regression.status)} capitalize`}>
                        {regression.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <Link href={`/runs/${regression.firstGoodRunId}`} className="text-primary hover:underline font-mono">
                        {regression.firstGoodRunId}
                      </Link>
                      <span className="text-muted-foreground block">CUPS {regression.firstGoodVersion}</span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <Link href={`/runs/${regression.firstBadRunId}`} className="text-primary hover:underline font-mono">
                        {regression.firstBadRunId}
                      </Link>
                      <span className="text-muted-foreground block">CUPS {regression.firstBadVersion}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-destructive tabular-nums">
                      {formatMetric(regression.metricsChange.before.ssim)} → {formatMetric(regression.metricsChange.after.ssim)}
                    </td>
                    <td className="px-4 py-3 text-xs">{regression.suspectedComponent || "Unknown"}</td>
                    <td className="px-4 py-3 text-xs">
                      {regression.relatedRepository ? (
                        <a
                          href={regression.relatedRepository}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          View
                        </a>
                      ) : (
                        <span className="text-muted-foreground">N/A</span>
                      )}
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
