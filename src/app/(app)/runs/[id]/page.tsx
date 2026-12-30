import provider from "@/lib/provider";
import RunDetailsClient from "./RunDetailsClient";

export async function generateStaticParams() {
  const runs = await provider.getTestRuns();
  return runs.map((run) => ({
    id: run.id,
  }));
}

export default async function RunDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [initialRun, initialResults] = await Promise.all([
    provider.getTestRun(id),
    provider.getTestResults(id),
  ]);

  if (!initialRun) {
    return <div>Run not found</div>;
  }

  return <RunDetailsClient initialRun={initialRun} initialResults={initialResults} runId={id} />;
}
