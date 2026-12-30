import { REPO_ACTIONS_API, REPO_URL } from "./config";

export { REPO_URL };

export type StepState = "pending" | "running" | "done" | "failed";

export interface Step {
  name: string;
  state: StepState;
}

export interface Progress {
  steps: Step[];
  testUrl?: string;
  deployUrl?: string;
  finished: boolean;
  failed: boolean;
}

export interface Tracker {
  startedAt: number;
  testId?: number;
  testUrl?: string;
  testDoneAt?: number;
}

export class RateLimitError extends Error {
  constructor(resetAt?: number) {
    const detail = resetAt
      ? ` Resets around ${new Date(resetAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`
      : "";
    super(`GitHub API rate limit reached.${detail}`);
    this.name = "RateLimitError";
  }
}

interface WorkflowRun {
  id: number;
  html_url: string;
  status: string;
  conclusion: string | null;
  created_at: string;
}

interface Job {
  completed_at: string | null;
  status: string;
  conclusion: string | null;
  steps?: { name: string; status: string; conclusion: string | null }[];
}

const TEST_STEPS = [
  ["Install CUPS and Ghostscript", "Install CUPS and Ghostscript"],
  ["Install Python dependencies", "Install image tools"],
  ["Run print tests", "Print and compare the test pages"],
  ["Commit results", "Save the results"],
] as const;

async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${REPO_ACTIONS_API}${path}`, { cache: "no-store" });
  if (response.status === 403 || response.status === 429) {
    const remaining = response.headers.get("x-ratelimit-remaining");
    const resetHeader = response.headers.get("x-ratelimit-reset");
    if (remaining === "0" || response.status === 429) {
      const resetMs = resetHeader ? Number(resetHeader) * 1000 : undefined;
      throw new RateLimitError(Number.isFinite(resetMs) ? resetMs : undefined);
    }
  }
  if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
  return response.json() as Promise<T>;
}

async function firstRunSince(workflow: string, event: string, since: number) {
  const data = await get<{ workflow_runs: WorkflowRun[] }>(
    `/workflows/${workflow}/runs?event=${event}&per_page=10`,
  );
  return data.workflow_runs.filter((run) => Date.parse(run.created_at) >= since).at(-1);
}

function stateOf(status?: string, conclusion?: string | null): StepState {
  if (status === "completed") return conclusion === "success" ? "done" : "failed";
  return status === "in_progress" ? "running" : "pending";
}

function build(
  tracker: Tracker,
  testStates: StepState[],
  waiting: StepState,
  deploy: StepState,
  deployUrl?: string,
): Progress {
  const steps: Step[] = [
    { name: "Request sent to GitHub", state: "done" },
    { name: "Wait for a test machine", state: waiting },
    ...TEST_STEPS.map(([, name], index) => ({ name, state: testStates[index] ?? "pending" })),
    { name: "Update this website", state: deploy },
  ];
  return {
    steps,
    testUrl: tracker.testUrl,
    deployUrl,
    finished: deploy === "done",
    failed: steps.some((step) => step.state === "failed"),
  };
}

export function initialProgress(tracker: Tracker): Progress {
  return build(tracker, [], "running", "pending");
}

export async function checkProgress(tracker: Tracker): Promise<Progress> {
  if (!tracker.testId) {
    const run = await firstRunSince("run-tests.yml", "workflow_dispatch", tracker.startedAt);
    if (!run) return initialProgress(tracker);
    tracker.testId = run.id;
    tracker.testUrl = run.html_url;
  }

  const allDone: StepState[] = TEST_STEPS.map(() => "done");
  let testFailed = false;

  if (!tracker.testDoneAt) {
    const { jobs } = await get<{ jobs: Job[] }>(`/runs/${tracker.testId}/jobs`);
    const job = jobs[0];
    if (!job) return initialProgress(tracker);
    const states = TEST_STEPS.map(([workflowName]) => {
      const step = job.steps?.find((candidate) => candidate.name === workflowName);
      return stateOf(step?.status, step?.conclusion);
    });
    const waiting: StepState = job.status === "queued" || job.status === "waiting" ? "running" : "done";
    if (job.status !== "completed") return build(tracker, states, waiting, "pending");
    if (job.conclusion === "cancelled") {
      return build(tracker, states.includes("failed") ? states : ["failed"], "done", "pending");
    }
    testFailed = job.conclusion !== "success";
    tracker.testDoneAt = Date.parse(job.completed_at ?? "") || Date.now();
    if (testFailed) {
      return build(tracker, states.includes("failed") ? states : ["failed"], "done", "running");
    }
  }

  const deploy = await firstRunSince("deploy.yml", "workflow_run", tracker.testDoneAt - 5000);
  if (!deploy) return build(tracker, allDone, "done", "running");
  const deployState = deploy.status === "completed" ? stateOf(deploy.status, deploy.conclusion) : "running";
  return build(tracker, allDone, "done", deployState, deploy.html_url);
}
