"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Quote,
  Save,
  ShieldCheck,
  Sparkles,
  Star,
  User,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { CardSkeleton, ErrorState, ScoreBadge, SkillChip } from "@/components/ui";
import { apiFetch, downloadResumePdf } from "@/lib/api";
import type { MatchResult } from "@/types/api";

export default function AIAnalysisDetailPage() {
  const params = useParams<{ matchId: string }>();
  const matchId = params.matchId;
  const { addToast } = useToast();

  const [match, setMatch] = useState<MatchResult | null>(null);
  const [notes, setNotes] = useState("");
  const [shortlisted, setShortlisted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalysis = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<MatchResult>(`/api/matching/analysis/${matchId}`);
      setMatch(data);
      setNotes(data.recruiter_notes || "");
      setShortlisted(data.is_shortlisted);
    } catch (err: any) {
      setError(err?.message || "Failed to load AI analysis.");
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadAnalysis();
  }, [loadAnalysis]);

  const handleSaveDecision = async () => {
    if (!match) return;
    setSaving(true);
    try {
      await apiFetch(`/api/candidates/matches/${match.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          is_shortlisted: shortlisted,
          recruiter_notes: notes,
        }),
      });
      addToast({
        type: "success",
        title: "Evaluation saved",
        message: "Shortlist status and recruiter notes updated.",
      });
      loadAnalysis();
    } catch (err: any) {
      addToast({ type: "error", title: "Save failed", message: err?.message });
    } finally {
      setSaving(false);
    }
  };

  const pillarData = match
    ? [
        { pillar: "Skills (50%)", score: match.skill_score },
        { pillar: "Experience (20%)", score: match.experience_score },
        { pillar: "Projects (20%)", score: match.project_score },
        { pillar: "Education (10%)", score: match.education_score },
      ]
    : [];

  return (
    <AppShell
      title="AI Analysis Details"
      subtitle="Structured Gemini extraction, verified evidence quotes, and weighted score breakdown"
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/matching"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Matching Results
          </Link>
          {match && (
            <button
              onClick={() => downloadResumePdf(match.resume_id, match.resume_filename)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              <Download className="h-4 w-4" />
              Download Resume PDF
            </button>
          )}
        </div>
      }
    >
      {loading ? (
        <CardSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAnalysis} />
      ) : match ? (
        <div className="space-y-6">
          {/* Top Header Summary */}
          <div className="rounded-xl border border-slate-200 bg-navy-900 p-6 text-white shadow-elevated">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-md bg-brand-600 px-2.5 py-0.5 text-xs font-bold tabular-nums">
                    Rank #{match.rank ?? "-"}
                  </span>
                  <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium">
                    {match.ai_analysis?.recommendation_tier || "Evaluated"}
                  </span>
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                    Mode: {match.analysis_mode}
                  </span>
                </div>
                <h2 className="text-2xl font-bold">{match.candidate_name}</h2>
                <p className="text-xs text-slate-300">
                  Evaluated for <strong className="text-white">{match.job_title}</strong> •{" "}
                  {match.candidate_experience_years.toFixed(1)} yrs verified experience
                </p>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-xs text-slate-300">Overall Match Score</p>
                  <p className="text-3xl font-extrabold text-white tabular-nums">
                    {match.overall_score.toFixed(1)}%
                  </p>
                </div>
                <Link
                  href={`/candidates/${match.candidate_id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-navy-900 hover:bg-slate-100"
                >
                  <User className="h-4 w-4 text-brand-600" />
                  Full Profile
                </Link>
              </div>
            </div>
            <p className="mt-4 rounded-lg bg-white/5 px-4 py-3 text-xs leading-relaxed text-slate-200 border border-white/10">
              {match.explanation}
            </p>
          </div>

          {/* Chart + Recruiter Decision */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-6 shadow-card">
              <h3 className="text-base font-bold text-navy-900 mb-1">
                Weighted Matching Pillar Breakdown
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Transparent Python scoring across verified evidence (50 / 20 / 20 / 10)
              </p>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pillarData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="pillar" tick={{ fontSize: 12, fill: "#334155" }} axisLine={false} tickLine={false} />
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
                    <Bar dataKey="score" name="Pillar Score %" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
              <h3 className="text-base font-bold text-navy-900">Recruiter Decision</h3>
              <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-navy-900 cursor-pointer">
                <span className="flex items-center gap-2">
                  <Star
                    className={`h-4 w-4 ${
                      shortlisted ? "fill-amber-400 text-amber-500" : "text-slate-400"
                    }`}
                  />
                  Shortlist for Interview
                </span>
                <input
                  type="checkbox"
                  checked={shortlisted}
                  onChange={(e) => setShortlisted(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600"
                />
              </label>

              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                  Recruiter Notes
                </label>
                <textarea
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add interview observations or follow-up questions..."
                  className="w-full rounded-lg border border-slate-300 p-3 text-xs text-navy-900 focus:border-brand-600 focus:outline-none"
                />
              </div>

              <button
                onClick={handleSaveDecision}
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Decision"}
              </button>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-[11px] text-emerald-900 flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>
                  {match.ai_analysis?.fairness_guardrail ||
                    "Protected attributes strictly excluded from scoring."}
                </span>
              </div>
            </div>
          </div>

          {/* Skills & Evidence Grid */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
              <h3 className="text-base font-bold text-navy-900 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-brand-600" />
                Skill Match &amp; Gap Matrix
              </h3>
              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-2">
                  Matched Required Skills ({match.matching_skills.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {match.matching_skills.length > 0 ? (
                    match.matching_skills.map((s) => <SkillChip key={s} label={s} variant="matched" />)
                  ) : (
                    <span className="text-xs text-slate-400">None matched</span>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold text-rose-700 mb-2">
                  Missing Required Skills ({match.missing_skills.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {match.missing_skills.length > 0 ? (
                    match.missing_skills.map((s) => <SkillChip key={s} label={s} variant="missing" />)
                  ) : (
                    <span className="text-xs text-emerald-700 font-medium">All required skills matched!</span>
                  )}
                </div>
              </div>
              {match.extra_relevant_skills.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-600 mb-2">
                    Additional Verified Skills
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {match.extra_relevant_skills.map((s) => (
                      <SkillChip key={s} label={s} />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
              <h3 className="text-base font-bold text-navy-900 flex items-center gap-2">
                <Quote className="h-4 w-4 text-brand-600" />
                Verified Evidence &amp; Strengths
              </h3>
              {Array.isArray(match.ai_analysis?.strengths) && match.ai_analysis.strengths.length > 0 && (
                <ul className="space-y-2">
                  {match.ai_analysis.strengths.map((st: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-slate-700">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{st}</span>
                    </li>
                  ))}
                </ul>
              )}
              {Array.isArray(match.ai_analysis?.evidence_quotes) &&
                match.ai_analysis.evidence_quotes.length > 0 && (
                  <div className="border-t border-slate-100 pt-3 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Verbatim Resume Evidence
                    </p>
                    {match.ai_analysis.evidence_quotes.map((q: string, idx: number) => (
                      <blockquote
                        key={idx}
                        className="rounded-lg border-l-2 border-brand-600 bg-slate-50 px-3 py-2 text-xs italic text-slate-700"
                      >
                        &ldquo;{q}&rdquo;
                      </blockquote>
                    ))}
                  </div>
                )}
            </div>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
