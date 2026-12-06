"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Award,
  Briefcase,
  Download,
  ExternalLink,
  FolderGit2,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CardSkeleton, ErrorState, ScoreBadge, SkillChip } from "@/components/ui";
import { apiFetch, downloadResumePdf } from "@/lib/api";
import type { CandidateDetail } from "@/types/api";

export default function CandidateProfileDetailPage() {
  const params = useParams<{ id: string }>();
  const candidateId = params.id;

  const [candidate, setCandidate] = useState<CandidateDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<CandidateDetail>(`/api/candidates/${candidateId}`);
      setCandidate(data);
    } catch (err: any) {
      setError(err?.message || "Failed to load candidate profile.");
    } finally {
      setLoading(false);
    }
  }, [candidateId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  return (
    <AppShell
      title={candidate ? candidate.full_name : "Candidate Profile"}
      subtitle={candidate?.current_title || "Verified candidate profile & matching dossier"}
      actions={
        <Link
          href="/candidates"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          All Candidates
        </Link>
      }
    >
      {loading ? (
        <CardSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadProfile} />
      ) : candidate ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left Column */}
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
              <div>
                <h2 className="text-xl font-bold text-navy-900">{candidate.full_name}</h2>
                <p className="text-sm font-medium text-brand-600">
                  {candidate.current_title || "Applicant"}
                </p>
              </div>
              {candidate.summary && (
                <p className="text-xs leading-relaxed text-slate-600">{candidate.summary}</p>
              )}
              <div className="space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-700">
                {candidate.email && (
                  <p className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-slate-400" />
                    {candidate.email}
                  </p>
                )}
                {candidate.phone && (
                  <p className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-slate-400" />
                    {candidate.phone}
                  </p>
                )}
                {candidate.location && (
                  <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-slate-400" />
                    {candidate.location}
                  </p>
                )}
                <p className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-slate-400" />
                  <strong className="text-navy-900 tabular-nums">
                    {candidate.total_experience_years.toFixed(1)} years
                  </strong>{" "}
                  verified experience
                </p>
              </div>
            </div>

            {/* Verified Skills */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
              <h3 className="text-sm font-bold text-navy-900 mb-3">
                Extracted Technical Skills ({candidate.extracted_skills.length})
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {candidate.extracted_skills.map((sk) => (
                  <SkillChip key={sk} label={sk} />
                ))}
              </div>
            </div>

            {/* Certifications */}
            {candidate.certifications.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
                <h3 className="text-sm font-bold text-navy-900 mb-3 flex items-center gap-2">
                  <Award className="h-4 w-4 text-brand-600" />
                  Certifications
                </h3>
                <ul className="space-y-2 text-xs text-slate-700">
                  {candidate.certifications.map((cert, i) => (
                    <li key={i} className="rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
                      {cert}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Stored Resumes */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
              <h3 className="text-sm font-bold text-navy-900 mb-3">Resume Documents</h3>
              <div className="space-y-2.5">
                {candidate.resumes.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-navy-900">{r.original_filename}</p>
                      <p className="text-[11px] text-slate-500">
                        {r.storage_provider === "google_drive" ? "Google Drive" : "Private Vault"} •{" "}
                        {(r.file_size_bytes / 1024).toFixed(1)} KB
                      </p>
                    </div>
                    <button
                      onClick={() => downloadResumePdf(r.id, r.original_filename)}
                      className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1.5 font-semibold text-white hover:bg-brand-700 shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      PDF
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right 2 Columns */}
          <div className="lg:col-span-2 space-y-6">
            {/* Job Match Scores */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
              <h3 className="text-base font-bold text-navy-900 mb-4">
                Job Matching Evaluations ({candidate.match_results.length})
              </h3>
              {candidate.match_results.length === 0 ? (
                <p className="text-xs text-slate-500">Not screened against any job yet.</p>
              ) : (
                <div className="space-y-3">
                  {candidate.match_results.map((m) => (
                    <div
                      key={m.match_id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="font-bold text-sm text-navy-900">{m.job_title}</span>
                          <ScoreBadge score={m.overall_score} />
                          {m.rank && (
                            <span className="text-xs font-semibold text-slate-500">
                              Rank #{m.rank}
                            </span>
                          )}
                        </div>
                        <Link
                          href={`/analysis/${m.match_id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
                        >
                          View Full AI Analysis
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                      <p className="text-xs text-slate-700">{m.explanation}</p>
                      <div className="flex flex-wrap gap-1">
                        {m.matching_skills.map((s) => (
                          <SkillChip key={s} label={s} variant="matched" />
                        ))}
                        {m.missing_skills.map((s) => (
                          <SkillChip key={s} label={s} variant="missing" />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Experience History */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
              <h3 className="text-base font-bold text-navy-900 mb-4 flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-brand-600" />
                Work Experience
              </h3>
              {candidate.experience_history.length === 0 ? (
                <p className="text-xs text-slate-500">No structured work history extracted.</p>
              ) : (
                <div className="space-y-4">
                  {candidate.experience_history.map((exp, idx) => (
                    <div key={idx} className="border-l-2 border-brand-600 pl-4">
                      <p className="text-sm font-bold text-navy-900">{exp.title}</p>
                      <p className="text-xs font-medium text-slate-600">
                        {exp.company} • {exp.duration}
                      </p>
                      {Array.isArray(exp.highlights) && exp.highlights.length > 0 && (
                        <ul className="mt-1.5 list-disc pl-4 space-y-1 text-xs text-slate-600">
                          {exp.highlights.map((h: string, i: number) => (
                            <li key={i}>{h}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Projects */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
              <h3 className="text-base font-bold text-navy-900 mb-4 flex items-center gap-2">
                <FolderGit2 className="h-4 w-4 text-brand-600" />
                Verified Projects
              </h3>
              {candidate.projects.length === 0 ? (
                <p className="text-xs text-slate-500">No projects extracted.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {candidate.projects.map((proj, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                    >
                      <p className="text-sm font-bold text-navy-900">{proj.name}</p>
                      <p className="text-xs text-slate-600">{proj.description}</p>
                      {proj.impact && (
                        <p className="text-[11px] font-semibold text-emerald-700">
                          Impact: {proj.impact}
                        </p>
                      )}
                      {Array.isArray(proj.technologies) && proj.technologies.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {proj.technologies.map((t: string) => (
                            <SkillChip key={t} label={t} />
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Education */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
              <h3 className="text-base font-bold text-navy-900 mb-4 flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-brand-600" />
                Education
              </h3>
              {candidate.education.length === 0 ? (
                <p className="text-xs text-slate-500">No education records extracted.</p>
              ) : (
                <div className="space-y-3">
                  {candidate.education.map((edu, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs"
                    >
                      <p className="font-bold text-navy-900">
                        {edu.degree} {edu.field_of_study ? `— ${edu.field_of_study}` : ""}
                      </p>
                      <p className="text-slate-600">
                        {edu.institution} {edu.graduation_year ? `(${edu.graduation_year})` : ""}
                      </p>
                    </div>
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
