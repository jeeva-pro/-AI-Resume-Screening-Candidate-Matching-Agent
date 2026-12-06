"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Award, Download, ExternalLink, FileSpreadsheet, Trophy } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import {
  CardSkeleton,
  EmptyState,
  ErrorState,
  ScoreBadge,
  SkillChip,
} from "@/components/ui";
import { apiFetch, downloadResumePdf } from "@/lib/api";
import type { Job, JobListResponse, MatchingResultsListResponse } from "@/types/api";

function TopCandidatesContent() {
  const searchParams = useSearchParams();
  const initialJobId = searchParams.get("jobId") || "";
  const { addToast } = useToast();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState(initialJobId);
  const [limit, setLimit] = useState<10 | 25 | 50>(50);
  const [data, setData] = useState<MatchingResultsListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<JobListResponse>("/api/jobs/?page_size=50")
      .then((res) => {
        setJobs(res.items);
        if (!selectedJobId && res.items.length > 0) {
          const preferred = res.items.find((j) => j.screened_count > 0) || res.items[0];
          setSelectedJobId(preferred.id);
        }
      })
      .catch(() => {});
  }, [selectedJobId]);

  const loadTop = useCallback(async () => {
    if (!selectedJobId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<MatchingResultsListResponse>(
        `/api/matching/${selectedJobId}/top-candidates?limit=${limit}`
      );
      setData(res);
    } catch (err: any) {
      setError(err?.message || "Failed to fetch top candidates.");
    } finally {
      setLoading(false);
    }
  }, [selectedJobId, limit]);

  useEffect(() => {
    loadTop();
  }, [loadTop]);

  const exportCsv = () => {
    if (!data || data.items.length === 0) return;
    const headers = [
      "Rank",
      "Candidate Name",
      "Email",
      "Overall Score",
      "Skill Score",
      "Experience Score",
      "Project Score",
      "Education Score",
      "Matching Skills",
      "Missing Skills",
    ];
    const rows = data.items.map((item, idx) => [
      item.rank ?? idx + 1,
      `"${item.candidate_name.replace(/"/g, '""')}"`,
      `"${item.candidate_email || ""}"`,
      item.overall_score,
      item.skill_score,
      item.experience_score,
      item.project_score,
      item.education_score,
      `"${item.matching_skills.join("; ")}"`,
      `"${item.missing_skills.join("; ")}"`,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `top_${limit}_candidates.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addToast({ type: "success", title: "Exported CSV", message: `Top ${limit} candidates downloaded.` });
  };

  return (
    <AppShell
      title="Top 50 Candidates Leaderboard"
      subtitle="Automatically ranked Top 10, Top 25, and Top 50 matching candidates per job"
      actions={
        <button
          onClick={exportCsv}
          disabled={!data || data.items.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50 disabled:opacity-40"
        >
          <FileSpreadsheet className="h-4 w-4 text-brand-600" />
          Export CSV
        </button>
      }
    >
      {/* Controls */}
      <div className="mb-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-md">
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-navy-900 focus:border-brand-600 focus:bg-white focus:outline-none"
          >
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} ({j.screened_count} screened)
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {([10, 25, 50] as const).map((tier) => (
            <button
              key={tier}
              onClick={() => setLimit(tier)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                limit === tier
                  ? "bg-brand-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Top {tier}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <CardSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadTop} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No ranked candidates yet"
          description="Screen uploaded PDF resumes against this job to generate the Top 10 / 25 / 50 leaderboard."
          action={
            selectedJobId ? (
              <Link
                href={`/screening?jobId=${selectedJobId}`}
                className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
              >
                Screen Resumes Now
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-900 text-[11px] font-semibold uppercase tracking-wider text-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Rank</th>
                  <th className="px-5 py-3.5">Candidate</th>
                  <th className="px-5 py-3.5">Overall</th>
                  <th className="px-5 py-3.5">Breakdown (S / E / P / Ed)</th>
                  <th className="px-5 py-3.5">Matched vs Missing Skills</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((item, idx) => {
                  const rank = item.rank ?? idx + 1;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                            rank === 1
                              ? "bg-amber-100 text-amber-800 border border-amber-300"
                              : rank <= 3
                              ? "bg-blue-100 text-brand-700 border border-blue-200"
                              : "bg-slate-100 text-navy-900"
                          }`}
                        >
                          {rank === 1 ? <Trophy className="h-3.5 w-3.5" /> : rank}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <Link
                          href={`/candidates/${item.candidate_id}`}
                          className="font-bold text-navy-900 hover:text-brand-600"
                        >
                          {item.candidate_name}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {item.candidate_title || "Applicant"} • {item.candidate_experience_years.toFixed(1)} yrs
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <ScoreBadge score={item.overall_score} />
                      </td>
                      <td className="px-5 py-4 text-xs font-mono text-slate-700 tabular-nums">
                        {item.skill_score.toFixed(0)}% / {item.experience_score.toFixed(0)}% /{" "}
                        {item.project_score.toFixed(0)}% / {item.education_score.toFixed(0)}%
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-1 max-w-md">
                          {item.matching_skills.slice(0, 4).map((s) => (
                            <SkillChip key={s} label={s} variant="matched" />
                          ))}
                          {item.missing_skills.slice(0, 2).map((s) => (
                            <SkillChip key={s} label={s} variant="missing" />
                          ))}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/analysis/${item.id}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                          >
                            Analysis
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                          <button
                            onClick={() => downloadResumePdf(item.resume_id, item.resume_filename)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                            title="Authorized PDF Download"
                          >
                            <Download className="h-3.5 w-3.5 text-brand-600" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function TopCandidatesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading top candidates...</div>}>
      <TopCandidatesContent />
    </Suspense>
  );
}
