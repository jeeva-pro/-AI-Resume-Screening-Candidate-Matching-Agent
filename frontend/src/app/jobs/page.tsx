"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  FileUp,
  MapPin,
  Play,
  Plus,
  Search,
  Trash2,
  Users,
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
import { apiFetch } from "@/lib/api";
import type { Job, JobListResponse } from "@/types/api";

export default function JobManagementPage() {
  const { addToast } = useToast();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        page_size: String(pageSize),
      });
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "all") params.set("status", statusFilter);

      const res = await apiFetch<JobListResponse>(`/api/jobs/?${params.toString()}`);
      setJobs(res.items);
      setTotal(res.total);
    } catch (err: any) {
      setError(err?.message || "Failed to load jobs.");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const handleToggleStatus = async (job: Job) => {
    const nextStatus = job.status === "open" ? "closed" : "open";
    try {
      await apiFetch(`/api/jobs/${job.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      addToast({
        type: "success",
        title: "Job updated",
        message: `'${job.title}' marked as ${nextStatus}.`,
      });
      loadJobs();
    } catch (err: any) {
      addToast({ type: "error", title: "Update failed", message: err?.message });
    }
  };

  const handleDelete = async (job: Job) => {
    if (!confirm(`Delete job '${job.title}' and its screening results?`)) return;
    try {
      await apiFetch(`/api/jobs/${job.id}`, { method: "DELETE" });
      addToast({ type: "success", title: "Job deleted", message: job.title });
      loadJobs();
    } catch (err: any) {
      addToast({ type: "error", title: "Delete failed", message: err?.message });
    }
  };

  return (
    <AppShell
      title="Job Management"
      subtitle="Manage open requisitions, required skills, and screening pipelines"
      actions={
        <Link
          href="/jobs/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          Create Job
        </Link>
      }
    >
      {/* Filters */}
      <div className="mb-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search job title, department, or location..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-navy-900 focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          {["all", "open", "closed", "draft"].map((st) => (
            <button
              key={st}
              onClick={() => {
                setPage(1);
                setStatusFilter(st);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                statusFilter === st
                  ? "bg-navy-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <CardSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadJobs} />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No job requisitions found"
          description="Create your first job opening to start uploading resumes and matching candidates."
          action={
            <Link
              href="/jobs/new"
              className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              Create Job Opening
            </Link>
          }
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-card overflow-hidden">
          <div className="divide-y divide-slate-200">
            {jobs.map((job) => (
              <div key={job.id} className="p-5 hover:bg-slate-50/50 transition-colors">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-base font-bold text-navy-900">{job.title}</h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                          job.status === "open"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
                        }`}
                      >
                        {job.status}
                      </span>
                      <span className="text-xs text-slate-500 flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {job.location}
                      </span>
                      <span className="text-xs text-slate-500">
                        • {job.min_experience_years}+ yrs exp
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2 max-w-3xl">
                      {job.description}
                    </p>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {job.required_skills.slice(0, 7).map((sk) => (
                        <SkillChip key={sk} label={sk} />
                      ))}
                      {job.required_skills.length > 7 && (
                        <span className="text-xs text-slate-500 self-center">
                          +{job.required_skills.length - 7} more
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="flex items-center gap-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs">
                      <div>
                        <p className="text-slate-500">Resumes</p>
                        <p className="font-bold text-navy-900 tabular-nums">{job.resumes_count}</p>
                      </div>
                      <div className="h-6 w-px bg-slate-200" />
                      <div>
                        <p className="text-slate-500">Screened</p>
                        <p className="font-bold text-navy-900 tabular-nums">{job.screened_count}</p>
                      </div>
                      <div className="h-6 w-px bg-slate-200" />
                      <div>
                        <p className="text-slate-500">Avg Match</p>
                        <div className="mt-0.5">
                          <ScoreBadge score={job.avg_score} />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/resumes/upload?jobId=${job.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                      >
                        <FileUp className="h-3.5 w-3.5 text-brand-600" />
                        Upload
                      </Link>
                      <Link
                        href={`/screening?jobId=${job.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Screen
                      </Link>
                      <Link
                        href={`/matching?jobId=${job.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                      >
                        <Users className="h-3.5 w-3.5 text-slate-600" />
                        Results
                      </Link>
                      <button
                        onClick={() => handleToggleStatus(job)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        {job.status === "open" ? "Close" : "Reopen"}
                      </button>
                      <button
                        onClick={() => handleDelete(job)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                        title="Delete job"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
        </div>
      )}
    </AppShell>
  );
}
