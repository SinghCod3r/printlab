import { PageHeader } from "@/components/ui";
import provider from "@/lib/provider";
import { RunForm } from "./run-form";


export default async function NewTestRunPage() {
  const testSuites = await provider.getTestSuites();

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Test Run"
        description="Start a real run on GitHub Actions"
      />
      <RunForm testSuites={testSuites} />
    </div>
  );
}
