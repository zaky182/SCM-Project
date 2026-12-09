"use client";

import React, { useCallback, useEffect, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";

interface VendorRfqRow {
  invitationId: string;
  prId: string;
  rfqNumber: string;
  prNumber: string;
  status: string;
  deadlineAt: string | null;
  invitedAt: string;
  canSubmit: boolean;
  items: Array<{
    id: string;
    qtyRequested: number;
    notes: string | null;
    part: {
      partNumber: string;
      name: string;
      uom: string;
      compatibleModels: string | null;
    };
  }>;
  myQuote: {
    id: string;
    quotedPrice: string | null;
    leadTimeDays: number;
    warrantyNotes: string | null;
    fileName: string | null;
    fileSize: number | null;
    isSelected: boolean;
    updatedAt: string;
  } | null;
}

export default function VendorPortalRfqPage() {
  const [vendorName, setVendorName] = useState<string>("");
  const [rfqs, setRfqs] = useState<VendorRfqRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [activeRfq, setActiveRfq] = useState<VendorRfqRow | null>(null);
  const [quotedPrice, setQuotedPrice] = useState("");
  const [leadTimeDays, setLeadTimeDays] = useState("7");
  const [warrantyNotes, setWarrantyNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadRfqs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/vendor-portal/rfqs", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat daftar permintaan quotation.");
      setVendorName(json.vendorName || "");
      setRfqs(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRfqs();
  }, [loadRfqs]);

  useEffect(() => {
    if (!activeRfq) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveRfq(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeRfq]);

  function openQuoteModal(rfq: VendorRfqRow) {
    setFeedback(null);
    setActiveRfq(rfq);
    setQuotedPrice(rfq.myQuote?.quotedPrice ?? "");
    setLeadTimeDays(String(rfq.myQuote?.leadTimeDays ?? 7));
    setWarrantyNotes(rfq.myQuote?.warrantyNotes ?? "");
    setFile(null);
  }

  async function handleSubmitQuote(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRfq) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("quotedPrice", quotedPrice);
      fd.append("leadTimeDays", leadTimeDays);
      fd.append("warrantyNotes", warrantyNotes);
      if (file) fd.append("file", file);

      const res = await fetch(`/api/vendor-portal/rfqs/${activeRfq.prId}/quote`, {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mengirim penawaran.");
      setActiveRfq(null);
      setFeedback({
        type: "ok",
        text: json.revised
          ? `Revisi quotation untuk ${activeRfq.rfqNumber} berhasil disimpan.`
          : `Quotation untuk ${activeRfq.rfqNumber} berhasil dikirim ke Tim Purchasing PT Harapan Mitra Lestari.`,
      });
      await loadRfqs();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal mengirim quotation." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[#d8d5cc] pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
          Vendor Portal: Permintaan Quotation (RFQ)
        </h1>
        <p className="mt-1 text-sm text-[#4f5663]">
          {vendorName ? `${vendorName} | ` : ""}Kirim ringkasan penawaran dan unggah file quotation resmi perusahaan Anda (PDF / Excel / Gambar, maks 5 MB).
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded border p-3 text-sm font-medium ${
            feedback.type === "ok"
              ? "border-[#86efac] bg-[#dcfce7] text-[#14532d]"
              : "border-[#fca5a5] bg-[#fee2e2] text-[#7f1d1d]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading && (
        <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
          Memuat undangan RFQ untuk perusahaan Anda...
        </div>
      )}

      {!loading && error && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-5 text-sm text-[#7f1d1d]">
          {error}
        </div>
      )}

      {!loading && !error && rfqs.length === 0 && (
        <div className="rounded border border-[#d8d5cc] bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#16191d]">Belum ada permintaan quotation (RFQ)</p>
          <p className="mt-1 text-sm text-[#4f5663]">
            Undangan RFQ dari Tim Purchasing PT Harapan Mitra Lestari akan tampil di halaman ini.
          </p>
        </div>
      )}

      {!loading && !error && rfqs.length > 0 && (
        <div className="space-y-4">
          {rfqs.map((rfq) => (
            <article key={rfq.invitationId} className="rounded border border-[#d8d5cc] bg-white p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#7a0000]">{rfq.rfqNumber}</span>
                    <StatusBadge status={rfq.status} />
                    {rfq.myQuote?.isSelected && (
                      <span className="rounded border border-[#15803d] bg-[#dcfce7] px-2 py-0.5 font-mono text-[11px] font-bold text-[#14532d]">
                        PENAWARAN TERPILIH
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-xs text-[#4f5663]">
                    Diundang: {new Date(rfq.invitedAt).toLocaleDateString("id-ID")}
                    {rfq.deadlineAt
                      ? ` | Batas Penawaran: ${new Date(rfq.deadlineAt).toLocaleDateString("id-ID")}`
                      : ""}
                  </div>
                </div>

                {rfq.canSubmit && (
                  <button
                    type="button"
                    onClick={() => openQuoteModal(rfq)}
                    className="min-h-10 rounded bg-[#d97706] px-4 text-xs font-semibold text-white hover:bg-[#b45309]"
                  >
                    {rfq.myQuote ? "Revisi Quotation / Ganti File" : "Submit Quotation"}
                  </button>
                )}
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#ebe9e2] bg-[#f9f8f5] text-[#4f5663]">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Part Number</th>
                      <th className="px-3 py-2 font-semibold">Deskripsi Spare Part</th>
                      <th className="px-3 py-2 text-right font-semibold">Qty Diminta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebe9e2]">
                    {rfq.items.map((it) => (
                      <tr key={it.id}>
                        <td className="px-3 py-2 font-mono font-bold text-[#16191d]">{it.part.partNumber}</td>
                        <td className="px-3 py-2">
                          <div>{it.part.name}</div>
                          {it.part.compatibleModels && (
                            <div className="text-[11px] text-[#4f5663]">Unit: {it.part.compatibleModels}</div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold">
                          {it.qtyRequested} {it.part.uom}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {rfq.myQuote && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded border border-[#ebe9e2] bg-[#f9f8f5] p-3 text-xs">
                  <div>
                    <div className="font-semibold text-[#16191d]">
                      Penawaran Anda: <span className="font-mono">{rfq.myQuote.quotedPrice}</span> | Lead Time:{" "}
                      <span className="font-mono">{rfq.myQuote.leadTimeDays} hari</span>
                    </div>
                    {rfq.myQuote.warrantyNotes && (
                      <div className="text-[#4f5663]">Garansi/Catatan: {rfq.myQuote.warrantyNotes}</div>
                    )}
                  </div>
                  {rfq.myQuote.fileName && (
                    <a
                      href={`/api/procurement/quotes/${rfq.myQuote.id}/file`}
                      className="inline-flex min-h-9 items-center rounded border border-[#1c2229] bg-white px-3 font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
                    >
                      Unduh File: {rfq.myQuote.fileName}
                    </a>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Modal Submit / Revisi Quotation */}
      {activeRfq && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="vq-title"
        >
          <form onSubmit={handleSubmitQuote} className="w-full max-w-md rounded border border-[#d8d5cc] bg-white p-5">
            <h2 id="vq-title" className="text-base font-bold text-[#16191d]">
              {activeRfq.myQuote ? "Revisi Quotation" : "Submit Quotation"}: <span className="font-mono">{activeRfq.rfqNumber}</span>
            </h2>
            <p className="mt-1 text-xs text-[#4f5663]">
              Isi ringkasan penawaran dan unggah dokumen quotation resmi perusahaan Anda (PDF/Excel/Gambar, maks 5 MB).
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="vq-price" className="mb-1 block text-xs font-semibold">Ringkasan Harga / Total Penawaran *</label>
                <input
                  id="vq-price"
                  required
                  placeholder="Misal: Rp 4.500.000 (belum PPN)"
                  value={quotedPrice}
                  onChange={(e) => setQuotedPrice(e.target.value)}
                  className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="vq-lt" className="mb-1 block text-xs font-semibold">Estimasi Pengiriman / Lead Time (Hari) *</label>
                <input
                  id="vq-lt"
                  type="number"
                  min="1"
                  required
                  value={leadTimeDays}
                  onChange={(e) => setLeadTimeDays(e.target.value)}
                  className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="vq-war" className="mb-1 block text-xs font-semibold">Garansi / Masa Berlaku Penawaran</label>
                <input
                  id="vq-war"
                  placeholder="OEM Original, valid 14 hari"
                  value={warrantyNotes}
                  onChange={(e) => setWarrantyNotes(e.target.value)}
                  className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="vq-file" className="mb-1 block text-xs font-semibold">
                  Upload File Quotation Resmi (PDF / Excel / JPG / PNG, maks 5 MB)
                </label>
                <input
                  id="vq-file"
                  type="file"
                  accept=".pdf,.xlsx,.xls,.jpg,.jpeg,.png"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="block w-full rounded border border-[#d8d5cc] p-2 text-xs"
                />
                {activeRfq.myQuote?.fileName && !file && (
                  <p className="mt-1 text-[11px] text-[#4f5663]">
                    File saat ini: <strong>{activeRfq.myQuote.fileName}</strong> (kosongkan jika tidak ingin mengganti file).
                  </p>
                )}
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setActiveRfq(null)} className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm">Batal</button>
              <button type="submit" disabled={submitting} className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309] disabled:opacity-60">
                {submitting ? "Mengunggah..." : "Kirim Quotation"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
