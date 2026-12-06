"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus, Save, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { apiFetch } from "@/lib/api";
import type { Job } from "@/types/api";

export default function CreateJobPage() {
  const router = useRouter();
  const { addToast } = useToast();

  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("Engineering");
  const [location, setLocation] = useState("Remote / Hybrid");
  const [employmentType, setEmploymentType] = useState("Full-time");
  const [minExperienceYears, setMinExperienceYears] = useState(3);
  const [qualification, setQualification] = useState(
    "Bachelor's Degree in Computer Science or related field"
  );
  const [description, setDescription] = useState("");

  const [reqSkillInput, setReqSkillInput] = useState("");
  const [requiredSkills, setRequiredSkills] = useState<string[]>([
    "Python",
    "FastAPI",
    "PostgreSQL",
  ]);

  const [prefSkillInput, setPrefSkillInput] = useState("");
  const [preferredSkills, setPreferredSkills] = useState<string[]>(["Docker", "Next.js"]);

  const [weights, setWeights] = useState({
    skills: 50,
    experience: 20,
    projects: 20,
    education: 10,
  });
  const [submitting, setSubmitting] = useState(false);

  const weightsSum = weights.skills + weights.experience + weights.projects + weights.education;

  const addSkill = (
    raw: string,
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    clear: () => void
  ) => {
    const items = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!items.length) return;
    const merged = [...list];
    for (const item of items) {
      if (!merged.some((x) => x.toLowerCase() === item.toLowerCase())) {
        merged.push(item);
      }
    }
    setList(merged);
    clear();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (requiredSkills.length === 0) {
      addToast({
        type: "error",
        title: "Required skills missing",
        message: "Add at least one required technical skill.",
      });
      return;
    }
    if (weightsSum !== 100) {
      addToast({
        type: "error",
        title: "Invalid scoring weights",
        message: "Weights for skills, experience, projects, and education must sum to 100%.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiFetch<Job>("/api/jobs/", {
        method: "POST",
        body: JSON.stringify({
          title,
          department,
          location,
          employment_type: employmentType,
          description,
          required_skills: requiredSkills,
          preferred_skills: preferredSkills,
          min_experience_years: Number(minExperienceYears),
          qualification,
          scoring_weights: {
            skills: weights.skills / 100,
            experience: weights.experience / 100,
            projects: weights.projects / 100,
            education: weights.education / 100,
          },
          status: "open",
        }),
      });
      addToast({
        type: "success",
        title: "Job requisition created",
        message: `'${created.title}' saved to PostgreSQL.`,
      });
      router.push(`/resumes/upload?jobId=${created.id}`);
    } catch (err: any) {
      addToast({
        type: "error",
        title: "Failed to create job",
        message: err?.message || "Please verify all job fields.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Create Job Requisition"
      subtitle="Define role requirements, required skills, and transparent matching weights"
      actions={
        <Link
          href="/jobs"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Jobs
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-card">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                Job Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Senior Full-Stack AI Engineer"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-navy-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                Department
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-navy-900 focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-navy-900 focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                Employment Type
              </label>
              <select
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-navy-900 focus:border-brand-600 focus:outline-none"
              >
                <option>Full-time</option>
                <option>Contract</option>
                <option>Part-time</option>
                <option>Internship</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                Minimum Experience (Years)
              </label>
              <input
                type="number"
                min={0}
                max={40}
                step={0.5}
                value={minExperienceYears}
                onChange={(e) => setMinExperienceYears(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-navy-900 focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                Required Qualification
              </label>
              <input
                type="text"
                required
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-navy-900 focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                Job Description *
              </label>
              <textarea
                required
                minLength={20}
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe responsibilities, tech stack, and impact expectations..."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-navy-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
              />
            </div>
          </div>

          {/* Required Skills */}
          <div>
            <label className="block text-xs font-semibold text-navy-900 mb-1.5">
              Required Skills * (press Enter or Add)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={reqSkillInput}
                onChange={(e) => setReqSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSkill(reqSkillInput, requiredSkills, setRequiredSkills, () =>
                      setReqSkillInput("")
                    );
                  }
                }}
                placeholder="e.g., TypeScript, Next.js, Google Gemini"
                className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-navy-900 focus:border-brand-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  addSkill(reqSkillInput, requiredSkills, setRequiredSkills, () =>
                    setReqSkillInput("")
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {requiredSkills.map((sk) => (
                <span
                  key={sk}
                  className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-brand-700"
                >
                  {sk}
                  <button
                    type="button"
                    onClick={() =>
                      setRequiredSkills((prev) => prev.filter((item) => item !== sk))
                    }
                    className="hover:text-rose-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Preferred Skills */}
          <div>
            <label className="block text-xs font-semibold text-navy-900 mb-1.5">
              Preferred / Bonus Skills
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={prefSkillInput}
                onChange={(e) => setPrefSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSkill(prefSkillInput, preferredSkills, setPreferredSkills, () =>
                      setPrefSkillInput("")
                    );
                  }
                }}
                placeholder="e.g., PyMuPDF, Recharts, Kubernetes"
                className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-navy-900 focus:border-brand-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  addSkill(prefSkillInput, preferredSkills, setPreferredSkills, () =>
                    setPrefSkillInput("")
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {preferredSkills.map((sk) => (
                <span
                  key={sk}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                >
                  {sk}
                  <button
                    type="button"
                    onClick={() =>
                      setPreferredSkills((prev) => prev.filter((item) => item !== sk))
                    }
                    className="hover:text-rose-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Transparent Weights */}
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
            <h2 className="text-base font-bold text-navy-900">Matching Weight Configuration</h2>
            <p className="mt-1 text-xs text-slate-500">
              Transparent Python scoring weights. Total must equal 100%.
            </p>

            <div className="mt-5 space-y-4">
              {(
                [
                  ["skills", "Required Skill Matching"],
                  ["experience", "Relevant Experience"],
                  ["projects", "Project Relevance"],
                  ["education", "Education Relevance"],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <div className="flex justify-between text-xs font-semibold text-navy-900 mb-1">
                    <span>{label}</span>
                    <span className="tabular-nums text-brand-600">{weights[key]}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={weights[key]}
                    onChange={(e) =>
                      setWeights((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                    }
                    className="w-full accent-brand-600"
                  />
                </div>
              ))}
            </div>

            <div
              className={`mt-5 rounded-lg border px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between ${
                weightsSum === 100
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              <span>Total Weight Allocation</span>
              <span className="tabular-nums">{weightsSum}%</span>
            </div>

            <button
              type="submit"
              disabled={submitting || weightsSum !== 100}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {submitting ? "Saving Job..." : "Save Job & Upload Resumes"}
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
}
