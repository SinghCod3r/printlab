"use client";

import { TestSuite } from "@/lib/types";
import { Card } from "@/components/ui";

export function RunForm({ testSuites }: { testSuites: TestSuite[] }) {
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const suite = String(new FormData(event.currentTarget).get("suite"));
    const title = encodeURIComponent(`Request Test Run: ${suite}`);
    const body = encodeURIComponent("Submit this issue to start the run. Only repository collaborators can trigger it.");
    window.open(`https://github.com/SinghCod3r/printlab/issues/new?title=${title}&body=${body}`, "_blank");
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card className="flex flex-col gap-1.5">
        <label htmlFor="suite" className="text-sm font-medium">Test Suite</label>
        <select id="suite" name="suite" className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" required>
          {testSuites.map((suite) => (
            <option key={suite.id} value={suite.type}>{suite.name}</option>
          ))}
        </select>
      </Card>
      <div className="flex justify-end">
        <button type="submit" className="px-4 py-2 text-sm font-medium text-primary-foreground bg-primary rounded-md shadow-sm hover:bg-primary/90">
          Request Test Run
        </button>
      </div>
    </form>
  );
}
