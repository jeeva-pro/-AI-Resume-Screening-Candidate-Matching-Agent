"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileSearch,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { CardSkeleton, ErrorState } from "@/components/ui";
import { apiFetch } from "@/lib/api";
import type { Job, JobListResponse, ScreeningRun } from "@/types/api";

const PIPELINE_STAGES = [
  { key: "pdf", label: "PDF Validation & Vault Check", desc: "Verify PDF headers & SHA-256 deduplication", icon: FileSearch },
  { key: "pymupdf", label: "PyMuPDF Text Extraction", desc: "Extract structured resume text & metadata", icon: Cpu },
  { key: "gemini", label: "Gemini Flash AI Analysis", desc: "Structured JSON skill & project extraction", icon: Sparkles },
  { key: "engine", label: "Deterministic Weighted Ranking", desc: "50% Skills • 20% Exp • 20% Projects • 10% Edu", icon: ShieldCheck },
];

function AIScreeningContent() {
  const searchParams = useSearchParams();
  const initialJobId = searchParams.get("jobId") || "";
  const { addToast } = useToast();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState(initialJobId);
  const [forceReprocess, setForceReprocess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [processing, setProcessing] = useState(false);
  const [activeStage, setActiveStage] = useState(-1);
  const [latestRun, setLatestRun] = useState<ScreeningRun | null>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<JobListResponse>("/api/jobs/?page_size=50");
      setJobs(res.items);
      if (!selectedJobId && res.items.length > 0) {
        setSelectedJobId(res.items[0].id);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load jobs.");
    } finally {
      setLoading(false);
    }
  }, [selectedJobId]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const handleRunScreening = async () => {
    if (!selectedJobId) {
      addToast({ type: "error", title: "Select a job", message: "Choose a job requisition to screen." });
      return;
    }

    setProcessing(true);
    setLatestRun(null);
    setActiveStage(0);

    const timer = setInterval(() => {
      setActiveStage((prev) => (prev < 3 ? prev + 1 : prev));
    }, 650);

    try {
      const run = await apiFetch<ScreeningRun>(`/api/matching/${selectedJobId}`, {
        method: "POST",
        body: JSON.stringify({ force_reprocess: forceReprocess }),
      });
      clearInterval(timer);
      setActiveStage(4);
      setLatestRun(run);
      addToast({
        type: "success",
        title: "AI Screening Complete",
        message: `Processed ${run.processed_count} resume(s), skipped ${run.skipped_duplicates} duplicate(s).`,
      });
    } catch (err: any) {
      clearInterval(timer);
      setActiveStage(-1);
      addToast({
        type: "error",
        title: "Screening failed",
        message: err?.message || "Unable to complete screening run.",
      });
    } finally {
      setProcessing(false);
    }
  };

  const selectedJob = jobs.find((j) => j.id === selectedJobId);

  return (
    <AppShell
      title="AI Screening Processing"
      subtitle="Orchestrate PyMuPDF extraction, Google Gemini structured analysis, and candidate scoring"
    >
      {loading ? (
        <CardSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadJobs} />
      ) : (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card space-y-5">
            <div className="grid gap-4 lg:grid-cols-3 lg:items-end">
              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                  Target Job Requisition
                </label>
                <select
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy-900 focus:border-brand-600 focus:outline-none"
                >
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} — {j.resumes_count} uploaded / {j.screened_count} screened
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={forceReprocess}
                    onChange={(e) => setForceReprocess(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600"
                  />
                  Force re-screen existing
                </label>
                <button
                  onClick={handleRunScreening}
                  disabled={processing || !selectedJobId}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
                >
                  {processing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      Start AI Screening
                    </>
                  )}
                </button>
              </div>
            </div>

            {selectedJob && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 flex flex-wrap gap-4">
                <span>
                  <strong className="text-navy-900">Required Skills:</strong>{" "}
                  {selectedJob.required_skills.join(", ")}
                </span>
                <span>
                  <strong className="text-navy-900">Min Experience:</strong>{" "}
                  {selectedJob.min_experience_years} yrs
                </span>
              </div>
            )}

            {/* 4-Stage Pipeline Stepper */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-2">
              {PIPELINE_STAGES.map((stage, idx) => {
                const Icon = stage.icon;
                const done = activeStage > idx;
                const current = processing && activeStage === idx;
                return (
                  <div
                    key={stage.key}
                    className={`rounded-xl border p-4 transition-all ${
                      done
                        ? "border-emerald-200 bg-emerald-50/60"
                        : current
                        ? "border-brand-500 bg-blue-50/70 ring-2 ring-brand-500/20"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                          done
                            ? "bg-emerald-600 text-white"
                            : current
                            ? "bg-brand-600 text-white"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : current ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Icon className="h-4 w-4" />
                        )}
                      </div>
                      <span className="text-[11px] font-bold text-slate-400">0{idx + 1}</span>
                    </div>
                    <p className="mt-3 text-xs font-bold text-navy-900">{stage.label}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{stage.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Screening Run Summary */}
          {latestRun && (
            <div className="rounded-xl border border-emerald-200 bg-white p-6 shadow-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Status: {latestRun.status}
                  </span>
                  <h2 className="mt-2 text-lg font-bold text-navy-900">
                    Screening Summary — {latestRun.job_title}
                  </h2>
                  <p className="text-xs text-slate-500">Model: {latestRun.model_name}</p>
                </div>
                <div className="flex gap-2">
                  <Link
                    href={`/matching?jobId=${latestRun.job_id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                  >
                    View Matching Results
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href={`/top-candidates?jobId=${latestRun.job_id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                  >
                    Top 50 Candidates
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
                {[
                  ["Total Resumes", latestRun.total_resumes],
                  ["Newly Screened", latestRun.processed_count],
                  ["Duplicates Skipped", latestRun.skipped_duplicates],
                  ["Average Score", `${latestRun.average_score.toFixed(1)}%`],
                  ["Top Score", `${latestRun.top_score.toFixed(1)}%`],
                ].map(([label, val]) => (
                  <div key={String(label)} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] font-medium text-slate-500">{label}</p>
                    <p className="mt-1 text-lg font-bold text-navy-900 tabular-nums">{val}</p>
                  </div>
                ))}
              </div>

              {latestRun.skipped_duplicates > 0 && latestRun.processed_count === 0 && (
                <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                  <span>
                    All resumes for this job were already screened. Enable &ldquo;Force re-screen existing&rdquo; to re-evaluate.
                  </span>
                  <button
                    onClick={() => {
                      setForceReprocess(true);
                    }}
                    className="inline-flex items-center gap-1 font-semibold underline"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Enable re-screen
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}

export default function AIScreeningPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading AI screening console...</div>}>
      <AIScreeningContent />
    </Suspense>
  );
}
