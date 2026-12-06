"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Award,
  Download,
  ExternalLink,
  Search,
  Sparkles,
  Star,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import {
  CardSkeleton,
  EmptyState,
  ErrorState,
  Pagination,
  ScoreBadge,
  SkillChip,
} from "@/components/ui";
import { apiFetch, downloadResumePdf } from "@/lib/api";
import type {
  Job,
  JobListResponse,
  MatchResult,
  MatchingResultsListResponse,
} from "@/types/api";

function MatchingResultsContent() {
  const searchParams = useSearchParams();
  const initialJobId = searchParams.get("jobId") || "";
  const { addToast } = useToast();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState(initialJobId);
  const [search, setSearch] = useState("");
  const [minScore, setMinScore] = useState(0);
  const [shortlistedOnly, setShortlistedOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [results, setResults] = useState<MatchingResultsListResponse | null>(null);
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

  const loadResults = useCallback(async () => {
    if (!selectedJobId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        page_size: "12",
      });
      if (search.trim()) params.set("search", search.trim());
      if (minScore > 0) params.set("min_score", String(minScore));
      if (shortlistedOnly) params.set("shortlisted_only", "true");

      const data = await apiFetch<MatchingResultsListResponse>(
        `/api/matching/${selectedJobId}/results?${params.toString()}`
      );
      setResults(data);
    } catch (err: any) {
      setError(err?.message || "Failed to load matching results.");
    } finally {
      setLoading(false);
    }
  }, [selectedJobId, page, search, minScore, shortlistedOnly]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  const toggleShortlist = async (item: MatchResult) => {
    try {
      await apiFetch(`/api/candidates/matches/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_shortlisted: !item.is_shortlisted }),
      });
      addToast({
        type: "success",
        title: !item.is_shortlisted ? "Candidate shortlisted" : "Removed from shortlist",
        message: item.candidate_name,
      });
      loadResults();
    } catch (err: any) {
      addToast({ type: "error", title: "Action failed", message: err?.message });
    }
  };

  return (
    <AppShell
      title="Candidate Matching Results"
      subtitle="Transparent candidate rankings, skill gap verification, and matching explanations"
      actions={
        selectedJobId ? (
          <Link
            href={`/top-candidates?jobId=${selectedJobId}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            <Award className="h-4 w-4" />
            View Top 50 Leaderboard
          </Link>
        ) : null
      }
    >
      {/* Filters Bar */}
      <div className="mb-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card lg:grid-cols-4">
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Job Requisition
          </label>
          <select
            value={selectedJobId}
            onChange={(e) => {
              setPage(1);
              setSelectedJobId(e.target.value);
            }}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-navy-900 focus:border-brand-600 focus:bg-white focus:outline-none"
          >
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Search Candidate
          </label>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Name, email, or file..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-navy-900 focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Minimum Score ({minScore}%)
          </label>
          <input
            type="range"
            min={0}
            max={90}
            step={5}
            value={minScore}
            onChange={(e) => {
              setPage(1);
              setMinScore(Number(e.target.value));
            }}
            className="mt-2 w-full accent-brand-600"
          />
        </div>

        <div className="flex items-end justify-between gap-2">
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-navy-900 cursor-pointer w-full">
            <input
              type="checkbox"
              checked={shortlistedOnly}
              onChange={(e) => {
                setPage(1);
                setShortlistedOnly(e.target.checked);
              }}
              className="h-4 w-4 rounded border-slate-300 text-brand-600"
            />
            Shortlisted Only
          </label>
        </div>
      </div>

      {loading ? (
        <CardSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadResults} />
      ) : !results || results.items.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No matching results found"
          description="Try lowering the minimum score filter or run AI Screening for this job requisition."
          action={
            selectedJobId ? (
              <Link
                href={`/screening?jobId=${selectedJobId}`}
                className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
              >
                Run AI Screening
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {/* Summary strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-navy-900 px-5 py-3.5 text-white">
            <div>
              <p className="text-xs text-slate-300">Active Requisition</p>
              <p className="text-sm font-bold">{results.job_title}</p>
            </div>
            <div className="flex items-center gap-6 text-xs">
              <div>
                <p className="text-slate-300">Matched Candidates</p>
                <p className="font-bold text-base tabular-nums">{results.total}</p>
              </div>
              <div>
                <p className="text-slate-300">Average Score</p>
                <p className="font-bold text-base tabular-nums">{results.average_score.toFixed(1)}%</p>
              </div>
              <div>
                <p className="text-slate-300">Top Score</p>
                <p className="font-bold text-base text-emerald-400 tabular-nums">
                  {results.top_score.toFixed(1)}%
                </p>
              </div>
            </div>
          </div>

          {/* Results Table */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-card overflow-hidden">
            <div className="divide-y divide-slate-200">
              {results.items.map((item) => (
                <div key={item.id} className="p-5 hover:bg-slate-50/70 transition-colors">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-2.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-navy-900 px-2 text-xs font-bold text-white tabular-nums">
                          #{item.rank ?? "-"}
                        </span>
                        <Link
                          href={`/candidates/${item.candidate_id}`}
                          className="text-base font-bold text-navy-900 hover:text-brand-600"
                        >
                          {item.candidate_name}
                        </Link>
                        <ScoreBadge score={item.overall_score} />
                        <span className="text-xs text-slate-500">
                          {item.candidate_title || "Applicant"} •{" "}
                          {item.candidate_experience_years.toFixed(1)} yrs exp
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-slate-700">{item.explanation}</p>

                      {/* Matched & Missing Skills */}
                      <div className="flex flex-wrap gap-1.5">
                        {item.matching_skills.map((sk) => (
                          <SkillChip key={`m-${sk}`} label={sk} variant="matched" />
                        ))}
                        {item.missing_skills.map((sk) => (
                          <SkillChip key={`x-${sk}`} label={sk} variant="missing" />
                        ))}
                      </div>
                    </div>

                    {/* Score Pillars & Actions */}
                    <div className="flex flex-col items-end gap-3 shrink-0">
                      <div className="grid grid-cols-4 gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-center text-[11px]">
                        <div>
                          <p className="text-slate-500">Skills</p>
                          <p className="font-bold text-navy-900 tabular-nums">{item.skill_score.toFixed(0)}%</p>
                        </div>
                        <div>
                          <p className="text-slate-500">Exp</p>
                          <p className="font-bold text-navy-900 tabular-nums">{item.experience_score.toFixed(0)}%</p>
                        </div>
                        <div>
                          <p className="text-slate-500">Projects</p>
                          <p className="font-bold text-navy-900 tabular-nums">{item.project_score.toFixed(0)}%</p>
                        </div>
                        <div>
                          <p className="text-slate-500">Edu</p>
                          <p className="font-bold text-navy-900 tabular-nums">{item.education_score.toFixed(0)}%</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => toggleShortlist(item)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                            item.is_shortlisted
                              ? "border-amber-300 bg-amber-50 text-amber-800"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              item.is_shortlisted ? "fill-amber-400 text-amber-500" : ""
                            }`}
                          />
                          {item.is_shortlisted ? "Shortlisted" : "Shortlist"}
                        </button>
                        <Link
                          href={`/analysis/${item.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                        >
                          AI Analysis
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          onClick={() => downloadResumePdf(item.resume_id, item.resume_filename)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                        >
                          <Download className="h-3.5 w-3.5 text-brand-600" />
                          PDF
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <Pagination page={page} pageSize={12} total={results.total} onPageChange={setPage} />
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function MatchingResultsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading matching results...</div>}>
      <MatchingResultsContent />
    </Suspense>
  );
}
