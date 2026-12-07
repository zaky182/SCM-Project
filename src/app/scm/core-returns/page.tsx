"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";

interface CoreReturnRow {
  id: string;
  docNumber: string;
  qtyRequired: number;
  qtyReturned: number;
  status: string;
  conditionNotes: string | null;
  returnedBy: string | null;
  receivedBy: string | null;
  createdAt: string;
  workOrder: { woNumber: string; title: string; status: string; unit: { code: string } | null };
  part: { partNumber: string; name: string; uom: string };
}

export default function CoreReturnsPage() {
  const [rows, setRows] = useState<CoreReturnRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/core-returns", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat data Core Return.");
      setRows(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function updateStatus(
    row: CoreReturnRow,
    status: "RECEIVED_AT_WAREHOUSE" | "SENT_TO_REBUILD" | "SCRAPPED"
  ) {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/core-returns/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          receivedBy: "Warehouse Keeper",
          returnedBy: "Mekanik Plant",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memperbarui status Core Return.");
      setFeedback({ type: "ok", text: `Status ${row.docNumber} diperbarui ke ${status.replaceAll("_", " ")}.` });
      await loadData();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal memperbarui." });
    } finally {
      setSubmitting(false);
    }
  }

  const pendingCount = rows.filter((r) => r.status === "PENDING").length;

  return (
    <div className="space-y-6">
      <div className="border-b border-[#d8d5cc] pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
          Core & Scrap Return Control (Barang Bekas)
        </h1>
        <p className="mt-1 text-sm text-[#4f5663]">
          Otomatis tercatat saat Goods Issue untuk part berflag Wajib Core Return. Work Order tidak dapat ditutup sebelum part bekas diserahkan ke Gudang.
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

      {pendingCount > 0 && (
        <div className="rounded border border-[#fcd34d] bg-[#fef3c7] p-4 text-sm font-semibold text-[#78350f]">
          {pendingCount} item barang bekas / core masih berstatus PENDING dan menahan penutupan Work Order terkait.
        </div>
      )}

      {loading && (
        <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
          Memuat daftar kewajiban Core / Scrap Return...
        </div>
      )}

      {!loading && error && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-5 text-[#7f1d1d]">
          <p className="text-sm font-semibold">{error}</p>
        </div>
      )}

      {!loading && !error && rows.length === 0 && (
        <div className="rounded border border-[#d8d5cc] bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#16191d]">Belum ada kewajiban Core Return</p>
          <p className="mt-1 text-sm text-[#4f5663]">
            Centang &quot;Wajib Core Return&quot; pada Master Part (seperti Alternator, Injector, Hydraulic Pump). Saat dikeluarkan lewat Goods Issue, catatan serah terima akan muncul otomatis di sini.
          </p>
        </div>
      )}

      {!loading && !error && rows.length > 0 && (
        <div className="space-y-3">
          {rows.map((r) => (
            <article key={r.id} className="flex flex-col gap-3 rounded border border-[#d8d5cc] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-[#16191d]">{r.docNumber}</span>
                  <StatusBadge status={r.status} />
                  <span className="font-mono text-xs text-[#b45309]">
                    {r.workOrder.woNumber} ({r.workOrder.unit?.code ?? "WS"})
                  </span>
                </div>
                <div className="mt-1 text-sm font-semibold text-[#16191d]">
                  <span className="font-mono">{r.part.partNumber}</span> | {r.part.name} ({r.qtyRequired} {r.part.uom})
                </div>
                {r.conditionNotes && <div className="mt-0.5 text-xs text-[#4f5663]">{r.conditionNotes}</div>}
              </div>

              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/print/core-return/${r.id}`}
                  className="inline-flex min-h-10 items-center rounded border border-[#d8d5cc] px-3 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
                >
                  Cetak Slip
                </Link>
                {r.status === "PENDING" && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => updateStatus(r, "RECEIVED_AT_WAREHOUSE")}
                    className="min-h-10 rounded bg-[#15803d] px-3 text-xs font-semibold text-white hover:bg-[#166534]"
                  >
                    Terima Barang Bekas di Gudang
                  </button>
                )}
                {r.status === "RECEIVED_AT_WAREHOUSE" && (
                  <>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => updateStatus(r, "SENT_TO_REBUILD")}
                      className="min-h-10 rounded border border-[#1c2229] px-3 text-xs font-semibold hover:bg-[#ebe9e2]"
                    >
                      Kirim ke Rebuild
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => updateStatus(r, "SCRAPPED")}
                      className="min-h-10 rounded border border-[#fca5a5] px-3 text-xs font-semibold text-[#b91c1c] hover:bg-[#fee2e2]"
                    >
                      Tandai Scrap
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
