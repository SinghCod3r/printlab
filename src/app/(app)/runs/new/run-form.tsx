"use client";

import { useState } from "react";
import { TestSuite } from "@/lib/types";
import { Card } from "@/components/ui";
import { RunProgress } from "./run-progress";

const TRIGGER_URL = process.env.NEXT_PUBLIC_TRIGGER_URL;
const FIELD = "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm";

export function RunForm({ testSuites }: { testSuites: TestSuite[] }) {
  const [isSending, setIsSending] = useState(false);
  const [status, setStatus] = useState("");
  const [startedAt, setStartedAt] = useState<number>();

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
      setStatus(response.ok ? "" : result.error);
      if (response.ok) setStartedAt(result.startedAt ?? requestedAt - 60000);
    } catch {
      setStatus("Could not reach the trigger service.");
    }
    setIsSending(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="suite" className="text-sm font-medium">Test Suite</label>
          <select id="suite" name="suite" className={FIELD} required>
            {testSuites.map((suite) => (
              <option key={suite.id} value={suite.type}>{suite.name}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="passphrase" className="text-sm font-medium">Passphrase</label>
          <input id="passphrase" name="passphrase" type="password" className={FIELD} required />
        </div>
      </Card>
      <div className="flex items-center justify-between gap-4">
        <p role="status" className="text-sm text-muted-foreground">
          {TRIGGER_URL ? status : "On-demand runs are not configured yet."}
        </p>
        <button type="submit" disabled={isSending || !TRIGGER_URL} className="px-4 py-2 text-sm font-medium text-primary-foreground bg-primary rounded-md shadow-sm hover:bg-primary/90 disabled:opacity-50">
          {isSending ? "Starting..." : "Run Test"}
        </button>
      </div>
      {startedAt && <RunProgress key={startedAt} startedAt={startedAt} />}
    </form>
  );
}
