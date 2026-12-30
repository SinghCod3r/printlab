"use client";

import { useMemo, useState } from "react";
import { AlertCircle, Ban, CheckCircle2, ChevronLeft, ChevronRight, Clock, ExternalLink, Search, XCircle } from "lucide-react";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import type { CIPipeline } from "@/lib/types";
import { formatDate, statusBg } from "@/lib/utils";

const PAGE_SIZE = 25;

function StatusIcon({ status }: { status: string }) {
  switch (status.toLowerCase()) {
    case "success":
    case "passed":
      return <CheckCircle2 className="text-emerald-600 h-5 w-5 shrink-0" />;
    case "failure":
    case "failed":
      return <XCircle className="text-red-600 h-5 w-5 shrink-0" />;
    case "action_required":
      return <AlertCircle className="text-amber-600 h-5 w-5 shrink-0" />;
    case "cancelled":
      return <Ban className="text-zinc-500 h-5 w-5 shrink-0" />;
    case "in_progress":
    case "running":
    default:
      return <Clock className="text-blue-600 h-5 w-5 shrink-0" />;
  }
}

export function PipelinesClient({
  pipelines,
  snapshotDate,
}: {
  pipelines: CIPipeline[];
  snapshotDate: string | null;
}) {
  const [query, setQuery] = useState("");
  const [repoFilter, setRepoFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const repositories = useMemo(
    () => [...new Set(pipelines.map((item) => item.repository))].sort(),
    [pipelines]
  );

  const statuses = useMemo(
    () => [...new Set(pipelines.map((item) => item.status))].sort(),
    [pipelines]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pipelines.filter((item) => {
      if (repoFilter !== "all" && item.repository !== repoFilter) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.repository.toLowerCase().includes(q) ||
        item.branch.toLowerCase().includes(q) ||
        item.commit.toLowerCase().includes(q)
      );
    });
  }, [pipelines, query, repoFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto">
      <PageHeader
        title="Upstream CI Pipelines"
        description={
          snapshotDate
            ? `Snapshot of ${pipelines.length} GitHub Actions runs across OpenPrinting repos (latest: ${formatDate(snapshotDate)})`
            : "GitHub Actions runs from OpenPrinting repositories"
        }
      />

      <Card className="grid sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-2.5" />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search repo, branch, or SHA..."
            className="h-9 w-full rounded-md border border-input bg-card pl-9 pr-3 text-sm"
            aria-label="Search pipelines"
          />
        </div>
        <select
          value={repoFilter}
          onChange={(event) => {
            setRepoFilter(event.target.value);
            setPage(1);
          }}
          className="h-9 rounded-md border border-input bg-card px-3 text-sm"
          aria-label="Filter by repository"
        >
          <option value="all">All repositories ({repositories.length})</option>
          {repositories.map((repo) => (
            <option key={repo} value={repo}>
              {repo}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setPage(1);
          }}
          className="h-9 rounded-md border border-input bg-card px-3 text-sm"
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          {statuses.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </Card>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Showing {visible.length} of {filtered.length} matching runs
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
            className="inline-flex items-center gap-1 rounded border border-border bg-card px-2 py-1 disabled:opacity-40 hover:bg-muted"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>
          <span className="tabular-nums">
            Page {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
            className="inline-flex items-center gap-1 rounded border border-border bg-card px-2 py-1 disabled:opacity-40 hover:bg-muted"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {visible.length === 0 ? (
          <EmptyState
            title="No Matching Pipelines"
            description="No upstream CI runs match the current search or filters."
          />
        ) : (
          visible.map((pipeline) => (
            <a
              key={pipeline.id}
              href={pipeline.url}
              target="_blank"
              rel="noreferrer"
              className="block"
            >
              <Card className="p-4 flex items-center gap-4 hover:border-primary/40 hover:shadow-sm transition-all">
                <StatusIcon status={pipeline.status} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">{pipeline.repository}</span>
                    <span className="text-muted-foreground text-xs truncate max-w-xs">{pipeline.branch}</span>
                  </div>
                  <div className="text-xs text-muted-foreground font-mono flex items-center gap-2 mt-0.5">
                    <span>{pipeline.commit.substring(0, 7)}</span>
                    <span>·</span>
                    <span className="font-sans">{formatDate(pipeline.triggeredAt)}</span>
                    <ExternalLink className="h-3 w-3" />
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="hidden sm:flex flex-col items-end text-xs">
                    <span className="text-muted-foreground">Duration</span>
                    <span className="font-medium tabular-nums">{pipeline.duration}s</span>
                  </div>
                  <Badge className={statusBg(pipeline.status)}>{pipeline.status}</Badge>
                </div>
              </Card>
            </a>
          ))
        )}
      </div>
    </div>
  );
}
