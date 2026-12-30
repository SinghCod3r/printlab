"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Card } from "@/components/ui";
import type { TestSuite } from "@/lib/types";
import { formatDuration } from "@/lib/utils";
import { RunProgress } from "./run-progress";

const TRIGGER_URL = process.env.NEXT_PUBLIC_TRIGGER_URL;
const FIELD = "flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function dispatchKey(suiteId: string): string {
  return suiteId.replace(/^suite-/, "");
}

export function RunForm({ testSuites }: { testSuites: TestSuite[] }) {
  const [selectedKey, setSelectedKey] = useState(
    testSuites[0] ? dispatchKey(testSuites[0].id) : "full"
  );
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [status, setStatus] = useState("");
  const [startedAt, setStartedAt] = useState<number>();

  const activeSuite = testSuites.find((suite) => dispatchKey(suite.id) === selectedKey);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!TRIGGER_URL) return;
    const form = new FormData(event.currentTarget);
    setIsSending(true);
    setStatus("");
    setStartedAt(undefined);
    const requestedAt = Date.now();
    try {
      const response = await fetch(TRIGGER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ suite: form.get("suite"), passphrase: form.get("passphrase") }),
      });
      const result = await response.json();
      setStatus(response.ok ? "" : result.error ?? "Trigger request failed.");
      if (response.ok) setStartedAt(result.startedAt ?? requestedAt - 60000);
    } catch {
      setStatus("Could not reach the trigger service.");
    }
    setIsSending(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="suite" className="text-sm font-medium">Test Suite</label>
          <select
            id="suite"
            name="suite"
            value={selectedKey}
            onChange={(event) => setSelectedKey(event.target.value)}
            className={FIELD}
            required
          >
            {testSuites.map((suite) => (
              <option key={suite.id} value={dispatchKey(suite.id)}>
                {suite.name} ({suite.testCaseIds.length} tests)
              </option>
            ))}
          </select>
          {activeSuite && (
            <p className="text-xs text-muted-foreground">
              {activeSuite.description} · Estimated ~{formatDuration(activeSuite.estimatedDuration)}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="passphrase" className="text-sm font-medium">Passphrase</label>
          <div className="relative">
            <input
              id="passphrase"
              name="passphrase"
              type={showPassphrase ? "text" : "password"}
              className={`${FIELD} pr-10`}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassphrase((value) => !value)}
              className="absolute right-2.5 top-2 text-muted-foreground hover:text-foreground"
              aria-label={showPassphrase ? "Hide passphrase" : "Show passphrase"}
            >
              {showPassphrase ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </Card>
      <div className="flex items-center justify-between gap-4">
        <p role="status" className="text-sm text-muted-foreground">
          {TRIGGER_URL ? status : "On-demand runs require NEXT_PUBLIC_TRIGGER_URL to be configured."}
        </p>
        <button
          type="submit"
          disabled={isSending || !TRIGGER_URL}
          className="px-4 py-2 text-sm font-medium text-primary-foreground bg-primary rounded-md shadow-sm hover:bg-primary/90 disabled:opacity-50"
        >
          {isSending ? "Starting..." : "Run Test"}
        </button>
      </div>
      {startedAt && <RunProgress key={startedAt} startedAt={startedAt} />}
    </form>
  );
}
