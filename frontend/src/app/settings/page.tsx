"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Cloud, Cpu, Database, Save, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import { apiFetch } from "@/lib/api";
import type { IntegrationStatus } from "@/types/api";

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const { addToast } = useToast();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [companyName, setCompanyName] = useState(user?.company_name || "");
  const [minShortlistScore, setMinShortlistScore] = useState(
    user?.settings_json?.min_shortlist_score ?? 75
  );
  const [emailNotifications, setEmailNotifications] = useState(
    user?.settings_json?.email_notifications ?? true
  );
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setCompanyName(user.company_name);
      setMinShortlistScore(user.settings_json?.min_shortlist_score ?? 75);
      setEmailNotifications(user.settings_json?.email_notifications ?? true);
    }
  }, [user]);

  useEffect(() => {
    apiFetch<IntegrationStatus>("/api/auth/integrations")
      .then(setIntegrations)
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/auth/settings", {
        method: "PUT",
        body: JSON.stringify({
          full_name: fullName,
          company_name: companyName,
          min_shortlist_score: Number(minShortlistScore),
          email_notifications: emailNotifications,
        }),
      });
      await refreshUser();
      addToast({
        type: "success",
        title: "Settings updated",
        message: "Recruiter preferences saved.",
      });
    } catch (err: any) {
      addToast({ type: "error", title: "Update failed", message: err?.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Workspace Settings"
      subtitle="Recruiter profile, Gemini AI status, Google Drive vault health, and fairness policies"
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-6 shadow-card space-y-5"
        >
          <h2 className="text-base font-bold text-navy-900">Recruiter Profile &amp; Thresholds</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-navy-900 focus:border-brand-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                Organization
              </label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-navy-900 focus:border-brand-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy-900 mb-1.5">
              Recommended Shortlist Score Threshold ({minShortlistScore}%)
            </label>
            <input
              type="range"
              min={50}
              max={95}
              step={5}
              value={minShortlistScore}
              onChange={(e) => setMinShortlistScore(Number(e.target.value))}
              className="w-full max-w-md accent-brand-600"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={emailNotifications}
              onChange={(e) => setEmailNotifications(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600"
            />
            Notify me when batch AI screening runs finish
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </form>

        {/* System Integrations Health */}
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
            <h2 className="text-base font-bold text-navy-900">Backend Integrations</h2>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between font-semibold text-navy-900">
                <span className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-brand-600" />
                  Google Gemini API
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    integrations?.gemini_configured
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {integrations?.gemini_configured ? "Connected" : "Fallback Mode"}
                </span>
              </div>
              <p className="text-slate-500">
                Model: <code className="font-mono">{integrations?.gemini_model || "gemini-3.5-flash-lite"}</code>
              </p>
              <p className="text-[11px] text-slate-500">
                Configured exclusively on backend via <code>GEMINI_API_KEY</code>.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between font-semibold text-navy-900">
                <span className="flex items-center gap-2">
                  <Cloud className="h-4 w-4 text-brand-600" />
                  Google Drive Vault
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    integrations?.google_drive_configured
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {integrations?.google_drive_configured ? "Active" : "Local Vault"}
                </span>
              </div>
              <p className="text-slate-500">
                Folder: <code className="font-mono">{integrations?.google_drive_folder_name || "AI_Resume_Screening_Vault"}</code>
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between font-semibold text-navy-900">
                <span className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-brand-600" />
                  Database Engine
                </span>
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-700">
                  {integrations?.database_dialect || "sqlite"}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Configure <code>DATABASE_URL</code> in <code>backend/.env</code> for PostgreSQL.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 text-xs text-emerald-950 space-y-2">
            <p className="font-bold flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Responsible AI &amp; Fairness Policy
            </p>
            <ul className="space-y-1 text-[11px] text-emerald-900">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                No protected characteristics used in extraction or ranking
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                Skills verified directly against PyMuPDF text
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                Sensitive PII redacted from server logs
              </li>
            </ul>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
