"use client";

import React, { useState } from "react";
import { ArrowRight, CheckCircle2, Lock, Mail, ShieldCheck, Sparkles, User as UserIcon, Building2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";

export default function LoginPage() {
  const { login, register } = useAuth();
  const { addToast } = useToast();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("recruiter@talentlens.ai");
  const [password, setPassword] = useState("Recruiter@2026");
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("TalentLens Recruiting");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
        addToast({ type: "success", title: "Welcome back", message: "Signed in to TalentLens AI." });
      } else {
        await register({
          email,
          full_name: fullName,
          password,
          company_name: companyName,
        });
        addToast({ type: "success", title: "Account created", message: "Your recruiter workspace is ready." });
      }
    } catch (err: any) {
      addToast({
        type: "error",
        title: mode === "login" ? "Sign in failed" : "Registration failed",
        message: err?.message || "Please verify your credentials.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      {/* Left Navy Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-navy-900 p-12 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">TalentLens AI</p>
            <p className="text-xs text-slate-300">Enterprise Resume Screening & Matching</p>
          </div>
        </div>

        <div className="max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-blue-200">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Verified Evidence & Fair-Ranking Engine
          </div>
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Screen hundreds of PDF resumes in seconds with transparent AI matching.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Upload bulk resumes to private Google Drive storage, extract structured skills and
            project evidence with PyMuPDF &amp; Google Gemini, and surface your Top 10 and Top 50
            candidates automatically.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-2">
            {[
              "50% Required Skill Verification",
              "20% Relevant Experience Depth",
              "20% Project Impact Alignment",
              "10% Education Relevance",
            ].map((item) => (
              <div key={item} className="flex items-center gap-2 text-xs text-slate-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-500" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Zero protected attributes used in candidate ranking. Powered by Google Gemini Flash, FastAPI &amp; PostgreSQL.
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex items-center justify-center px-6 py-12 bg-slate-50">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-elevated">
          <div className="mb-6">
            <div className="flex items-center gap-2 lg:hidden mb-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <span className="font-bold text-navy-900">TalentLens AI</span>
            </div>
            <h2 className="text-2xl font-bold text-navy-900">
              {mode === "login" ? "Recruiter Sign In" : "Create Recruiter Account"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {mode === "login"
                ? "Access your jobs, candidate rankings, and AI screening analytics."
                : "Set up a new recruiter workspace in seconds."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <UserIcon className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Elena Rostova"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-navy-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                    Company / Organization
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-navy-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                Work Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="recruiter@company.com"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-navy-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-navy-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60 transition-colors"
            >
              {submitting ? "Authenticating..." : mode === "login" ? "Sign In" : "Create Account"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {mode === "login" && (
            <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 text-xs text-navy-900">
              <p className="font-semibold text-brand-700">Pre-seeded Demo Recruiter</p>
              <p className="mt-1 text-slate-600">
                Email: <code className="font-mono text-navy-900">recruiter@talentlens.ai</code>
              </p>
              <p className="text-slate-600">
                Password: <code className="font-mono text-navy-900">Recruiter@2026</code>
              </p>
            </div>
          )}

          <div className="mt-6 text-center text-xs text-slate-600">
            {mode === "login" ? (
              <>
                New to TalentLens AI?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setEmail("");
                    setPassword("");
                  }}
                  className="font-semibold text-brand-600 hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setEmail("recruiter@talentlens.ai");
                    setPassword("Recruiter@2026");
                  }}
                  className="font-semibold text-brand-600 hover:underline"
                >
                  Sign in instead
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
