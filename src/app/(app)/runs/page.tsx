import Link from "next/link";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import provider from "@/lib/provider";
import { formatDate, formatDuration, statusBg } from "@/lib/utils";

export default async function RunsPage() {
  const runs = await provider.getTestRuns();

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto">
      <PageHeader
        title="Test Runs"
        description="History of recorded cupsfilter test executions"
        actions={
          <Link
            href="/runs/new"
            className="inline-flex items-center justify-center rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4 py-2 transition-colors"
          >
            New Test Run
          </Link>
        }
      />

      {runs.length === 0 ? (
        <Card>
          <EmptyState
            title="No Test Runs"
            description="No test runs have been recorded yet."
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {runs.map((run) => (
            <Link key={run.id} href={`/runs/${run.id}`}>
              <Card className="p-4 hover:border-primary/40 hover:shadow-sm transition-all flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-semibold font-mono text-sm">{run.id}</div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {formatDate(run.startedAt)} · {run.config.printerModelId} · CUPS {run.config.cupsVersionId} · {run.config.testSuiteId}
                  </div>
                </div>
                <div className="flex items-center gap-6 text-right shrink-0">
                  <div className="hidden sm:block text-xs">
                    <div className="text-muted-foreground">Duration</div>
                    <div className="font-medium tabular-nums">{formatDuration(run.duration ?? 0)}</div>
                  </div>
                  <div className="hidden sm:block text-xs">
                    <div className="text-muted-foreground">Passed / Total</div>
                    <div className="font-medium tabular-nums">
                      <span className={run.failedTests > 0 ? "text-red-600" : "text-emerald-600"}>
                        {run.passedTests}
                      </span>{" "}
                      / {run.totalTests}
                    </div>
                  </div>
                  <Badge className={`${statusBg(run.status)} capitalize`}>
                    {run.status}
                  </Badge>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
