"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Cloud,
  Download,
  FileText,
  FileUp,
  Play,
  Trash2,
  UploadCloud,
  AlertCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { CardSkeleton, EmptyState, Pagination } from "@/components/ui";
import { apiFetch, downloadResumePdf } from "@/lib/api";
import type {
  Job,
  JobListResponse,
  ResumeBulkUploadResponse,
  ResumeItem,
  ResumeListResponse,
} from "@/types/api";

function ResumeUploadContent() {
  const searchParams = useSearchParams();
  const initialJobId = searchParams.get("jobId") || "";
  const { addToast } = useToast();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState(initialJobId);
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadReport, setUploadReport] = useState<ResumeBulkUploadResponse | null>(null);

  const [resumes, setResumes] = useState<ResumeItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loadingList, setLoadingList] = useState(true);
  const [dragActive, setDragActive] = useState(false);

  const loadJobsAndResumes = useCallback(async () => {
    setLoadingList(true);
    try {
      const [jobsRes, resList] = await Promise.all([
        apiFetch<JobListResponse>("/api/jobs/?page_size=50"),
        apiFetch<ResumeListResponse>(
          `/api/resumes/?page=${page}&page_size=10${
            selectedJobId ? `&job_id=${selectedJobId}` : ""
          }`
        ),
      ]);
      setJobs(jobsRes.items);
      setResumes(resList.items);
      setTotal(resList.total);
    } catch (err: any) {
      addToast({ type: "error", title: "Load error", message: err?.message });
    } finally {
      setLoadingList(false);
    }
  }, [page, selectedJobId, addToast]);

  useEffect(() => {
    loadJobsAndResumes();
  }, [loadJobsAndResumes]);

  const handleFilesSelected = (files: FileList | null) => {
    if (!files) return;
    const validAndAll = Array.from(files);
    setQueuedFiles((prev) => [...prev, ...validAndAll]);
  };

  const handleUpload = async () => {
    if (queuedFiles.length === 0) {
      addToast({ type: "error", title: "No files selected", message: "Choose at least one PDF resume." });
      return;
    }
    setUploading(true);
    setUploadReport(null);
    try {
      const formData = new FormData();
      if (selectedJobId) {
        formData.append("job_id", selectedJobId);
      }
      for (const file of queuedFiles) {
        formData.append("files", file);
      }
      const report = await apiFetch<ResumeBulkUploadResponse>("/api/resumes/upload", {
        method: "POST",
        body: formData,
      });
      setUploadReport(report);
      setQueuedFiles([]);
      addToast({
        type: "success",
        title: "Upload processed",
        message: `${report.uploaded_count} uploaded, ${report.duplicate_count} duplicate, ${report.failed_count} failed.`,
      });
      loadJobsAndResumes();
    } catch (err: any) {
      addToast({
        type: "error",
        title: "Upload failed",
        message: err?.message || "Failed to upload resume PDFs.",
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <AppShell
      title="Resume Upload & PDF Vault"
      subtitle="Bulk upload candidate PDF resumes to Google Drive & extract text with PyMuPDF"
      actions={
        selectedJobId ? (
          <Link
            href={`/screening?jobId=${selectedJobId}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            <Play className="h-4 w-4" />
            Run AI Screening
          </Link>
        ) : (
          <Link
            href="/screening"
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            <Play className="h-4 w-4" />
            Go to AI Screening
          </Link>
        )
      }
    >
      <div className="space-y-6">
        {/* Upload Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                Assign Resumes to Job Requisition
              </label>
              <select
                value={selectedJobId}
                onChange={(e) => {
                  setPage(1);
                  setSelectedJobId(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy-900 focus:border-brand-600 focus:outline-none"
              >
                <option value="">All / Unassigned Resume Library</option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title} ({j.department})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-xs text-navy-900">
              <Cloud className="h-4 w-4 shrink-0 text-brand-600" />
              <span>
                PDFs are validated (type, magic header, max 10MB), deduplicated via SHA-256, and stored privately.
              </span>
            </div>
          </div>

          {/* Drag & Drop Zone */}
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFilesSelected(e.dataTransfer.files);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
              dragActive
                ? "border-brand-600 bg-blue-50/70"
                : "border-slate-300 bg-slate-50/60 hover:border-brand-500 hover:bg-blue-50/30"
            }`}
          >
            <UploadCloud className="h-10 w-10 text-brand-600" />
            <p className="mt-3 text-sm font-semibold text-navy-900">
              Drag &amp; drop multiple PDF resumes here, or click to browse
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supports up to 50 PDF files per batch • Max 10 MB per file
            </p>
            <input
              type="file"
              accept=".pdf,application/pdf"
              multiple
              onChange={(e) => handleFilesSelected(e.target.files)}
              className="hidden"
            />
          </label>

          {/* Queued files */}
          {queuedFiles.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-navy-900">
                  {queuedFiles.length} file(s) ready to upload
                </p>
                <button
                  type="button"
                  onClick={() => setQueuedFiles([])}
                  className="text-xs font-medium text-rose-600 hover:underline"
                >
                  Clear queue
                </button>
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
                {queuedFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between px-3.5 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="h-4 w-4 text-brand-600 shrink-0" />
                      <span className="truncate font-medium text-navy-900">{file.name}</span>
                      <span className="text-slate-400 tabular-nums">
                        ({(file.size / 1024).toFixed(1)} KB)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={handleUpload}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
                >
                  <FileUp className="h-4 w-4" />
                  {uploading ? "Uploading & Extracting Text..." : "Upload & Parse PDFs"}
                </button>
              </div>
            </div>
          )}

          {/* Upload Result Banner */}
          {uploadReport && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                <span className="text-emerald-700">Uploaded: {uploadReport.uploaded_count}</span>
                <span className="text-amber-700">Duplicates Skipped: {uploadReport.duplicate_count}</span>
                <span className="text-rose-700">Failed / Invalid: {uploadReport.failed_count}</span>
              </div>
              <ul className="space-y-1.5 text-xs">
                {uploadReport.results.map((item, i) => (
                  <li key={i} className="flex items-center gap-2">
                    {item.status === "uploaded" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                    )}
                    <span className="font-medium text-navy-900">{item.filename}</span>
                    <span className="uppercase text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-slate-200">
                      {item.status}
                    </span>
                    {item.error && <span className="text-slate-500">— {item.error}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Uploaded Resumes Table */}
        {loadingList ? (
          <CardSkeleton rows={5} />
        ) : resumes.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No resumes uploaded yet"
            description="Upload one or more candidate PDF resumes above to extract text and run AI matching."
          />
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white shadow-card overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
              <h2 className="text-sm font-bold text-navy-900">Uploaded Resume Vault ({total})</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">File Name</th>
                    <th className="px-5 py-3">Candidate</th>
                    <th className="px-5 py-3">Job</th>
                    <th className="px-5 py-3">Storage</th>
                    <th className="px-5 py-3">Extraction</th>
                    <th className="px-5 py-3 text-right">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {resumes.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <p className="font-medium text-navy-900">{r.original_filename}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {(r.file_size_bytes / 1024).toFixed(1)} KB • {r.page_count} pg
                        </p>
                      </td>
                      <td className="px-5 py-3 text-xs">
                        {r.candidate_id ? (
                          <Link
                            href={`/candidates/${r.candidate_id}`}
                            className="font-semibold text-brand-600 hover:underline"
                          >
                            {r.candidate_name || "View Profile"}
                          </Link>
                        ) : (
                          <span className="text-slate-400">Unparsed</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-600">
                        {r.job_title || "Library"}
                      </td>
                      <td className="px-5 py-3 text-xs">
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-700">
                          {r.storage_provider === "google_drive" ? "Google Drive" : "Private Vault"}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-xs">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${
                            r.extraction_status === "extracted"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {r.extraction_status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          onClick={() => downloadResumePdf(r.id, r.original_filename)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                        >
                          <Download className="h-3.5 w-3.5 text-brand-600" />
                          Download
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} pageSize={10} total={total} onPageChange={setPage} />
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function ResumeUploadPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading upload workbench...</div>}>
      <ResumeUploadContent />
    </Suspense>
  );
}
