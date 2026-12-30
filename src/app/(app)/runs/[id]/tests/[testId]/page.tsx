import provider from "@/lib/provider";
import TestResultClient from "./TestResultClient";

export async function generateStaticParams() {
  const runs = await provider.getTestRuns();
  return runs.flatMap((run) =>
    run.results.map((result) => ({
      id: run.id,
      testId: result.testCaseId,
    }))
  );
}

export default async function TestResultPage({
  params,
}: {
  params: Promise<{ id: string; testId: string }>;
}) {
  const { id, testId } = await params;
  const [run, result] = await Promise.all([
    provider.getTestRun(id),
    provider.getTestResult(id, testId),
  ]);

  if (!run || !result) {
    return <div>Test run or result not found</div>;
  }

  return <TestResultClient run={run} result={result} />;
}
