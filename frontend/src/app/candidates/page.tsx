"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Download, Mail, Search, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  CardSkeleton,
  EmptyState,
  ErrorState,
  Pagination,
  ScoreBadge,
  SkillChip,
} from "@/components/ui";
import { apiFetch, downloadResumePdf } from "@/lib/api";
import type { CandidateListResponse, CandidateSummary } from "@/types/api";

export default function CandidatesDirectoryPage() {
  const [candidates, setCandidates] = useState<CandidateSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCandidates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), page_size: "12" });
      if (search.trim()) params.set("search", search.trim());
      const res = await apiFetch<CandidateListResponse>(`/api/candidates/?${params.toString()}`);
      setCandidates(res.items);
      setTotal(res.total);
    } catch (err: any) {
      setError(err?.message || "Failed to load candidates.");
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    loadCandidates();
  }, [loadCandidates]);

  return (
    <AppShell
      title="Candidate Profiles"
      subtitle="Browse extracted candidate profiles, verified skills, and uploaded PDF resumes"
    >
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search candidate name, email, role, or location..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-navy-900 focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <CardSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadCandidates} />
      ) : candidates.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No candidates found"
          description="Upload PDF resumes to populate candidate profiles automatically."
          action={
            <Link
              href="/resumes/upload"
              className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              Upload Resumes
            </Link>
          }
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Candidate</th>
                  <th className="px-5 py-3">Experience</th>
                  <th className="px-5 py-3">Extracted Skills</th>
                  <th className="px-5 py-3">Best Match</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {candidates.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <Link
                        href={`/candidates/${c.id}`}
                        className="font-bold text-navy-900 hover:text-brand-600"
                      >
                        {c.full_name}
                      </Link>
                      <p className="text-xs text-slate-500">{c.current_title || "Applicant"}</p>
                      {c.email && (
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                          <Mail className="h-3 w-3" />
                          {c.email}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-xs font-semibold text-navy-900 tabular-nums">
                      {c.total_experience_years.toFixed(1)} yrs
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-1 max-w-sm">
                        {c.extracted_skills.slice(0, 5).map((s) => (
                          <SkillChip key={s} label={s} />
                        ))}
                        {c.extracted_skills.length > 5 && (
                          <span className="text-[11px] text-slate-500 self-center">
                            +{c.extracted_skills.length - 5}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      {c.latest_score !== null ? (
                        <div>
                          <ScoreBadge score={c.latest_score} />
                          <p className="mt-1 text-[11px] text-slate-500 truncate max-w-[160px]">
                            {c.latest_job_title}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Not screened</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={`/candidates/${c.id}`}
                          className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                        >
                          Open Profile
                        </Link>
                        {c.latest_resume_id && (
                          <button
                            onClick={() =>
                              downloadResumePdf(c.latest_resume_id!, `${c.full_name}_resume.pdf`)
                            }
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-navy-900 hover:bg-slate-50"
                            title="Download Resume PDF"
                          >
                            <Download className="h-4 w-4 text-brand-600" />
                          </button>
                        )}
                      </div>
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
