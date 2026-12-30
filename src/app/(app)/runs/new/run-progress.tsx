"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Circle, ExternalLink, Loader2, XCircle } from "lucide-react";
import { Card } from "@/components/ui";
import { withBasePath } from "@/lib/config";
import { checkProgress, initialProgress, type Progress, RateLimitError, REPO_URL, type StepState, type Tracker } from "@/lib/track-run";

const POLL_MS = 20000;
const TIMEOUT_MS = 15 * 60 * 1000;
const LINK = "inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline";

const ICONS: Record<StepState, React.ReactNode> = {
  pending: <Circle className="h-5 w-5 text-zinc-300" />,
  running: <Loader2 className="h-5 w-5 animate-spin text-primary" />,
  done: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
  failed: <XCircle className="h-5 w-5 text-red-600" />,
};

export function RunProgress({ startedAt }: { startedAt: number }) {
  const [progress, setProgress] = useState<Progress>(() => initialProgress({ startedAt }));
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const tracker: Tracker = { startedAt };
    const deadline = Date.now() + TIMEOUT_MS;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;

    const poll = async () => {
      let done = false;
      try {
        const next = await checkProgress(tracker);
        if (stopped) return;
        setProgress(next);
        setNotice("");
        done = next.finished;
      } catch (error) {
        if (stopped) return;
        if (error instanceof RateLimitError) {
          setNotice(`${error.message} Follow progress directly on GitHub.`);
          return;
        }
        setNotice("Live status is unavailable right now. Retrying, or follow the run on GitHub.");
      }
      if (done) return;
      if (Date.now() > deadline) {
        setNotice("This is taking longer than expected. Check the run on GitHub.");
        return;
      }
      timer = setTimeout(poll, POLL_MS);
    };

    timer = setTimeout(poll, 4000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [startedAt]);

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-lg font-medium" role="status">
        {progress.finished && progress.failed
          ? "Run finished with failures"
          : progress.finished
            ? "Run complete"
            : progress.failed
              ? "Run failed"
              : "Run in progress"}
      </h2>
      <ol className="flex flex-col gap-3">
        {progress.steps.map((step) => (
          <li key={step.name} className="flex items-center gap-3 text-sm">
            {ICONS[step.state]}
            <span className={step.state === "pending" ? "text-muted-foreground" : "font-medium"}>
              {step.name}
            </span>
          </li>
        ))}
      </ol>
      {notice && <p className="text-sm text-muted-foreground">{notice}</p>}
      <div className="flex flex-wrap items-center gap-4 border-t border-border pt-4">
        {progress.finished && (
          <button
            type="button"
            onClick={() => window.location.assign(withBasePath("/runs"))}
            className="px-4 py-2 text-sm font-medium text-primary-foreground bg-primary rounded-md hover:bg-primary/90"
          >
            View results
          </button>
        )}
        <a className={LINK} href={progress.testUrl ?? `${REPO_URL}/actions/workflows/run-tests.yml`} target="_blank" rel="noreferrer">
          Test run on GitHub <ExternalLink className="h-3.5 w-3.5" />
        </a>
        <a className={LINK} href={progress.deployUrl ?? `${REPO_URL}/actions/workflows/deploy.yml`} target="_blank" rel="noreferrer">
          Website update on GitHub <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </Card>
  );
}
