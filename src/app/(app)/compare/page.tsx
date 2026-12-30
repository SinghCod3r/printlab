import provider from "@/lib/provider";
import { CompareClient } from "./CompareClient";

export default async function ComparePage() {
  const runs = await provider.getTestRuns();
  const completedRuns = runs.filter((run) =>
    run.status === "passed" || run.status === "failed" || run.status === "completed"
  );
  return <CompareClient runs={completedRuns} />;
}
