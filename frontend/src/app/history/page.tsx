"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, History } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  CardSkeleton,
  EmptyState,
  ErrorState,
  Pagination,
  ScoreBadge,
} from "@/components/ui";
import { apiFetch } from "@/lib/api";
import type { ScreeningHistoryListResponse, ScreeningRun } from "@/types/api";

export default function ScreeningHistoryPage() {
  const [runs, setRuns] = useState<ScreeningRun[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), page_size: "12" });
      if (statusFilter !== "all") params.set("status", statusFilter);
      const res = await apiFetch<ScreeningHistoryListResponse>(
        `/api/screening/history?${params.toString()}`
      );
      setRuns(res.items);
      setTotal(res.total);
    } catch (err: any) {
      setError(err?.message || "Failed to load screening history.");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <AppShell
      title="Screening History"
      subtitle="Audit trail of all AI resume screening runs, model versions, and score summaries"
    >
      <div className="mb-6 flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="flex items-center gap-2">
          {["all", "completed", "partial_failure", "failed"].map((st) => (
            <button
              key={st}
              onClick={() => {
                setPage(1);
                setStatusFilter(st);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                statusFilter === st
                  ? "bg-navy-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {st.replace("_", " ")}
            </button>
          ))}
        </div>
        <Link
          href="/screening"
          className="rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
        >
          New Screening Run
        </Link>
      </div>

      {loading ? (
        <CardSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadHistory} />
      ) : runs.length === 0 ? (
        <EmptyState
          icon={History}
          title="No screening runs logged yet"
          description="Launch an AI screening run to see historical execution metrics here."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-5 py-3">Job Requisition</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Processed / Skipped</th>
                  <th className="px-5 py-3">Avg / Top Score</th>
                  <th className="px-5 py-3">Model</th>
                  <th className="px-5 py-3 text-right">Results</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {runs.map((run) => (
                  <tr key={run.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 text-xs text-slate-600 tabular-nums">
                      {new Date(run.started_at).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-navy-900">
                      {run.job_title || run.job_id}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          run.status === "completed"
                            ? "bg-emerald-50 text-emerald-700"
                            : run.status === "partial_failure"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {run.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700 tabular-nums">
                      <strong>{run.processed_count}</strong> / {run.total_resumes} •{" "}
                      <span className="text-slate-500">{run.skipped_duplicates} dup</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <ScoreBadge score={run.average_score} />
                        <span className="text-xs text-slate-500 tabular-nums">
                          Top {run.top_score.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-mono text-slate-600">
                      {run.model_name}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/matching?jobId=${run.job_id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                      >
                        View
                        <ExternalLink className="h-3.5 w-3.5 text-brand-600" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pageSize={12} total={total} onPageChange={setPage} />
        </div>
      )}
    </AppShell>
  );
}
