"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Award,
  Briefcase,
  CheckCircle2,
  FileText,
  FileUp,
  Plus,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import {
  CardSkeleton,
  EmptyState,
  ErrorState,
  ScoreBadge,
  SkillChip,
  StatCard,
} from "@/components/ui";
import { apiFetch } from "@/lib/api";
import type { DashboardStats } from "@/types/api";

const BAR_COLORS = ["#059669", "#2563EB", "#4F46E5", "#D97706", "#DC2626"];

export default function RecruiterDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<DashboardStats>("/api/dashboard/stats");
      setStats(data);
    } catch (err: any) {
      setError(err?.message || "Failed to load dashboard metrics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return (
    <AppShell
      title="Recruiter Dashboard"
      subtitle="Live AI screening metrics, candidate matching analytics, and top talent pipeline"
      actions={
        <>
          <Link
            href="/resumes/upload"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50"
          >
            <FileUp className="h-4 w-4 text-brand-600" />
            Upload Resumes
          </Link>
          <Link
            href="/jobs/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            Create Job
          </Link>
        </>
      }
    >
      {loading ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <CardSkeleton key={i} rows={1} />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <CardSkeleton rows={5} />
            <CardSkeleton rows={5} />
          </div>
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadStats} />
      ) : stats ? (
        <div className="space-y-6">
          {/* KPI Row */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Jobs"
              value={stats.total_jobs}
              subtitle={`${stats.open_jobs} active open requisitions`}
              icon={Briefcase}
              accent="navy"
            />
            <StatCard
              title="Total Resumes Uploaded"
              value={stats.total_resumes_uploaded}
              subtitle="Stored securely in PDF vault"
              icon={FileText}
              accent="blue"
            />
            <StatCard
              title="Candidates Screened"
              value={stats.candidates_screened}
              subtitle={`${stats.shortlisted_count} shortlisted by recruiters`}
              icon={Users}
              accent="indigo"
            />
            <StatCard
              title="Average Matching Score"
              value={`${stats.average_matching_score.toFixed(1)}%`}
              subtitle="Weighted 50/20/20/10 engine"
              icon={TrendingUp}
              accent="emerald"
            />
          </div>

          {/* Analytics Row (Recharts) */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-navy-900">
                    Candidate Matching Analytics
                  </h2>
                  <p className="text-xs text-slate-500">
                    Score distribution across all screened candidates
                  </p>
                </div>
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700">
                  Live Distribution
                </span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.score_distribution} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="bucket" tick={{ fontSize: 12, fill: "#475569" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#475569" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0B1D39",
                        border: "none",
                        borderRadius: "8px",
                        color: "#fff",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="count" name="Candidates" radius={[6, 6, 0, 0]}>
                      {stats.score_distribution.map((_, idx) => (
                        <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-navy-900">
                    Job Role Benchmark Comparison
                  </h2>
                  <p className="text-xs text-slate-500">
                    Average vs top matching scores by job requisition
                  </p>
                </div>
                <Link
                  href="/matching"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
                >
                  Explore Results
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.job_performance_analytics} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="job_title" tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: "#475569" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0B1D39",
                        border: "none",
                        borderRadius: "8px",
                        color: "#fff",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="average_score" name="Avg Score %" fill="#2563EB" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="top_score" name="Top Score %" fill="#0B1D39" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Bottom Split: Top Matching Candidates + Recent Screening Activities */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white shadow-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                <div className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-brand-600" />
                  <h2 className="text-base font-bold text-navy-900">Top Matching Candidates</h2>
                </div>
                <Link
                  href="/top-candidates"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
                >
                  View Top 50
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {stats.top_matching_candidates.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={Users}
                    title="No screened candidates yet"
                    description="Upload PDF resumes and trigger AI Screening to rank candidates."
                    action={
                      <Link
                        href="/screening"
                        className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                      >
                        Run AI Screening
                      </Link>
                    }
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Rank</th>
                        <th className="px-5 py-3">Candidate</th>
                        <th className="px-5 py-3">Role Matched</th>
                        <th className="px-5 py-3">Key Matched Skills</th>
                        <th className="px-5 py-3 text-right">Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {stats.top_matching_candidates.map((cand, idx) => (
                        <tr key={cand.match_id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-5 py-3.5 font-semibold text-navy-900 tabular-nums">
                            #{cand.rank ?? idx + 1}
                          </td>
                          <td className="px-5 py-3.5">
                            <Link
                              href={`/candidates/${cand.candidate_id}`}
                              className="font-semibold text-navy-900 hover:text-brand-600"
                            >
                              {cand.candidate_name}
                            </Link>
                            <p className="text-xs text-slate-500 truncate max-w-[200px]">
                              {cand.candidate_title || "Applicant"}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-xs font-medium text-slate-700">
                            {cand.job_title}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-wrap gap-1">
                              {cand.matching_skills.slice(0, 3).map((sk) => (
                                <SkillChip key={sk} label={sk} variant="matched" />
                              ))}
                              {cand.matching_skills.length > 3 && (
                                <span className="text-[11px] text-slate-500 self-center">
                                  +{cand.matching_skills.length - 3}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Link href={`/analysis/${cand.match_id}`}>
                              <ScoreBadge score={cand.overall_score} />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-brand-600" />
                  <h2 className="text-base font-bold text-navy-900">Recent Screening Activities</h2>
                </div>
                <Link href="/history" className="text-xs font-semibold text-brand-600 hover:underline">
                  History
                </Link>
              </div>
              {stats.recent_screening_activities.length === 0 ? (
                <p className="text-sm text-slate-500">No recent activities logged yet.</p>
              ) : (
                <ul className="space-y-3.5">
                  {stats.recent_screening_activities.map((act) => (
                    <li
                      key={act.id}
                      className="flex items-start gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-navy-900 leading-snug">
                          {act.description}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          {new Date(act.created_at).toLocaleString()}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
