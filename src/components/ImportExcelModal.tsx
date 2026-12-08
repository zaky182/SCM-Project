"use client";

import React, { useEffect, useState } from "react";

interface ImportResult {
  created: number;
  updated: number;
  skipped: number;
  errors: string[];
}

interface ImportExcelModalProps {
  title: string;
  description: string;
  templateUrl: string;
  importUrl: string;
  onSuccess: () => void;
  onClose: () => void;
}

export function ImportExcelModal({
  title,
  description,
  templateUrl,
  importUrl,
  onSuccess,
  onClose,
}: ImportExcelModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [actorName, setActorName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Pilih file Excel (.xlsx, .xls, atau .csv) terlebih dahulu.");
      return;
    }

    setUploading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      if (actorName.trim()) {
        formData.append("actorName", actorName.trim());
      }

      const res = await fetch(importUrl, {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memproses file Excel.");
      }

      setResult(json.data);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan saat import.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="w-full max-w-lg rounded border border-[#d8d5cc] bg-white p-5">
        <div className="mb-3 flex items-center justify-between border-b border-[#ebe9e2] pb-3">
          <h2 id="import-modal-title" className="text-base font-bold text-[#16191d]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog import Excel"
            className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#d8d5cc] text-[#4f5663] hover:bg-[#ebe9e2]"
          >
            ✕
          </button>
        </div>

        <p className="text-xs text-[#4f5663]">{description}</p>

        <div className="mt-3 rounded border border-[#d8d5cc] bg-[#f9f8f5] p-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-[#16191d]">
              <strong>Langkah 1:</strong> Unduh template Excel resmi agar nama kolom cocok 100%.
            </div>
            <a
              href={templateUrl}
              className="inline-flex min-h-9 shrink-0 items-center justify-center rounded border border-[#1c2229] bg-white px-3 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
            >
              Unduh Template (.xlsx)
            </a>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label htmlFor="imp-file" className="mb-1 block text-xs font-semibold text-[#16191d]">
              Langkah 2: Pilih File Excel (.xlsx / .xls / .csv) *
            </label>
            <input
              id="imp-file"
              type="file"
              accept=".xlsx,.xls,.csv"
              required
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full rounded border border-[#d8d5cc] bg-white p-2 text-xs"
            />
          </div>

          <div>
            <label htmlFor="imp-actor" className="mb-1 block text-xs font-semibold text-[#16191d]">
              Nama Petugas (Dicatat di Log HM / Kartu Stok)
            </label>
            <input
              id="imp-actor"
              placeholder="Admin Plant / Admin Gudang"
              value={actorName}
              onChange={(e) => setActorName(e.target.value)}
              className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
            />
          </div>

          {error && (
            <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-3 text-xs font-medium text-[#7f1d1d]">
              {error}
            </div>
          )}

          {result && (
            <div className="rounded border border-[#86efac] bg-[#dcfce7] p-3 text-xs text-[#14532d]">
              <div className="font-bold">Import Selesai</div>
              <div className="mt-1 font-mono">
                Baru dibuat: {result.created} | Diperbarui: {result.updated} | Dilewati: {result.skipped}
              </div>
              {result.errors.length > 0 && (
                <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[#7f1d1d]">
                  {result.errors.slice(0, 8).map((errLine, idx) => (
                    <li key={idx}>{errLine}</li>
                  ))}
                  {result.errors.length > 8 && (
                    <li>...dan {result.errors.length - 8} catatan error lainnya.</li>
                  )}
                </ul>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm font-medium text-[#16191d]"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={uploading || !file}
              className="min-h-11 rounded bg-[#d97706] px-5 text-sm font-semibold text-white hover:bg-[#b45309] disabled:opacity-60"
            >
              {uploading ? "Memproses Excel..." : "Upload & Import Data"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
