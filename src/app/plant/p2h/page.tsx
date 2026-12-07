"use client";

import React, { useCallback, useEffect, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";

interface UnitOption {
  id: string;
  code: string;
  name: string;
  model: string;
  currentHm: number;
}

interface BacklogRow {
  id: string;
  backlogNumber: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  reportedBy: string;
  createdAt: string;
  unit: { code: string; name: string };
  p2h: { docNumber: string } | null;
  workOrder: { woNumber: string; status: string } | null;
}

interface P2hRow {
  id: string;
  docNumber: string;
  inspectorName: string;
  shift: string;
  hmReading: number;
  overallCondition: string;
  inspectedAt: string;
  unit: { code: string; name: string };
  backlogs: Array<{ id: string; backlogNumber: string }>;
}

const DEFAULT_CHECKLIST = [
  "Level Oli Engine & Kebocoran",
  "Level Oli Hidrolik & Selang/Hose",
  "Air Radiator / Sistem Pendingin",
  "Sistem Rem & Kemudi / Track",
  "Lampu Kerja, Klakson & Alarm Mundur",
  "Tekanan Ban / Kondisi Undercarriage",
  "APAR & Kelengkapan Keselamatan Kabin",
];

export default function P2hBacklogPage() {
  const [tab, setTab] = useState<"P2H" | "BACKLOG">("P2H");
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [inspections, setInspections] = useState<P2hRow[]>([]);
  const [backlogs, setBacklogs] = useState<BacklogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [p2hForm, setP2hForm] = useState({
    unitId: "",
    inspectorName: "",
    shift: "SHIFT 1",
    hmReading: "",
    overallCondition: "SAFE" as "SAFE" | "ATTENTION" | "UNSAFE",
    notes: "",
  });

  const [checklist, setChecklist] = useState(
    DEFAULT_CHECKLIST.map((item) => ({ item, status: "OK" as "OK" | "ABNORMAL", note: "" }))
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uRes, pRes, bRes] = await Promise.all([
        fetch("/api/units", { cache: "no-store" }),
        fetch("/api/p2h", { cache: "no-store" }),
        fetch("/api/backlogs", { cache: "no-store" }),
      ]);
      const [uJson, pJson, bJson] = await Promise.all([uRes.json(), pRes.json(), bRes.json()]);
      if (!pRes.ok) throw new Error(pJson.error || "Gagal memuat data P2H.");
      if (uRes.ok) setUnits(uJson.data);
      setInspections(pJson.data);
      if (bRes.ok) setBacklogs(bJson.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function handleUnitChange(unitId: string) {
    const selected = units.find((u) => u.id === unitId);
    setP2hForm((prev) => ({
      ...prev,
      unitId,
      hmReading: selected ? String(selected.currentHm) : "",
    }));
  }

  async function handleSubmitP2h(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/p2h", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...p2hForm,
          hmReading: Number(p2hForm.hmReading),
          checklist,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan P2H.");
      setFeedback({
        type: "ok",
        text: `P2H ${json.data.p2h.docNumber} tersimpan. ${
          json.data.backlogsCreated > 0
            ? `${json.data.backlogsCreated} temuan abnormal otomatis masuk ke antrean Backlog.`
            : "Unit dalam kondisi baik tanpa temuan abnormal."
        }`,
      });
      setChecklist(DEFAULT_CHECKLIST.map((item) => ({ item, status: "OK", note: "" })));
      setP2hForm({ unitId: "", inspectorName: "", shift: "SHIFT 1", hmReading: "", overallCondition: "SAFE", notes: "" });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal menyimpan P2H." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConvertBacklog(backlog: BacklogRow) {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/backlogs/${backlog.id}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ openedBy: "Plant Planner" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mengonversi backlog ke WO.");
      setFeedback({
        type: "ok",
        text: `Backlog ${backlog.backlogNumber} berhasil dikonversi menjadi Work Order ${json.data.wo.woNumber}.`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal konversi backlog." });
    } finally {
      setSubmitting(false);
    }
  }

  const openBacklogsCount = backlogs.filter((b) => b.status === "OPEN").length;

  return (
    <div className="space-y-6">
      <div className="border-b border-[#d8d5cc] pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
          P2H (Daily Inspection) & Backlog Management
        </h1>
        <p className="mt-1 text-sm text-[#4f5663]">
          Inspeksi harian operator sebelum operasi. Item abnormal otomatis masuk Backlog untuk dijadwalkan menjadi WO.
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

      <div className="flex flex-wrap gap-2" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "P2H"}
          onClick={() => setTab("P2H")}
          className={`min-h-11 rounded border px-4 text-sm font-semibold ${
            tab === "P2H"
              ? "border-[#1c2229] bg-[#1c2229] text-white"
              : "border-[#d8d5cc] bg-white text-[#4f5663] hover:bg-[#ebe9e2]"
          }`}
        >
          Form Inspeksi P2H Harian
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "BACKLOG"}
          onClick={() => setTab("BACKLOG")}
          className={`min-h-11 rounded border px-4 text-sm font-semibold ${
            tab === "BACKLOG"
              ? "border-[#1c2229] bg-[#1c2229] text-white"
              : "border-[#d8d5cc] bg-white text-[#4f5663] hover:bg-[#ebe9e2]"
          }`}
        >
          Antrean Backlog ({openBacklogsCount} Terbuka)
        </button>
      </div>

      {loading && (
        <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
          Memuat data P2H dan Backlog...
        </div>
      )}

      {!loading && error && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-5 text-[#7f1d1d]">
          <p className="text-sm font-semibold">{error}</p>
          <button type="button" onClick={loadAll} className="mt-3 min-h-11 rounded bg-[#7f1d1d] px-4 text-sm font-semibold text-white">Coba Lagi</button>
        </div>
      )}

      {!loading && !error && tab === "P2H" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form onSubmit={handleSubmitP2h} className="space-y-4 rounded border border-[#d8d5cc] bg-white p-5 lg:col-span-7">
            <h2 className="text-base font-bold text-[#16191d]">Input P2H Operator (Mobile Friendly)</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="p2h-unit" className="mb-1 block text-xs font-semibold">Unit Alat Berat *</label>
                <select id="p2h-unit" required value={p2hForm.unitId} onChange={(e) => handleUnitChange(e.target.value)} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                  <option value="">Pilih unit...</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>{u.code} ({u.model})</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="p2h-hm" className="mb-1 block text-xs font-semibold">HM Saat Cek *</label>
                <input id="p2h-hm" type="number" step="0.1" required value={p2hForm.hmReading} onChange={(e) => setP2hForm({ ...p2hForm, hmReading: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
              </div>
              <div>
                <label htmlFor="p2h-op" className="mb-1 block text-xs font-semibold">Nama Operator / Inspektor *</label>
                <input id="p2h-op" required placeholder="Nama operator" value={p2hForm.inspectorName} onChange={(e) => setP2hForm({ ...p2hForm, inspectorName: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
              </div>
              <div>
                <label htmlFor="p2h-shift" className="mb-1 block text-xs font-semibold">Shift & Kondisi Akhir *</label>
                <div className="flex gap-2">
                  <select id="p2h-shift" value={p2hForm.shift} onChange={(e) => setP2hForm({ ...p2hForm, shift: e.target.value })} className="min-h-11 w-1/2 rounded border border-[#d8d5cc] bg-white px-2 text-sm">
                    <option value="SHIFT 1">SHIFT 1</option>
                    <option value="SHIFT 2">SHIFT 2</option>
                  </select>
                  <select aria-label="Kondisi akhir unit" value={p2hForm.overallCondition} onChange={(e) => setP2hForm({ ...p2hForm, overallCondition: e.target.value as "SAFE" | "ATTENTION" | "UNSAFE" })} className="min-h-11 w-1/2 rounded border border-[#d8d5cc] bg-white px-2 text-sm">
                    <option value="SAFE">Aman Operasi</option>
                    <option value="ATTENTION">Perlu Perhatian</option>
                    <option value="UNSAFE">Tidak Aman (Stop)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="border-t border-[#ebe9e2] pt-3">
              <div className="mb-2 text-xs font-semibold uppercase text-[#4f5663]">
                Ceklist Pemeriksaan (Pilih ABNORMAL jika ada temuan)
              </div>
              <div className="space-y-2">
                {checklist.map((row, idx) => (
                  <div key={row.item} className="rounded border border-[#ebe9e2] bg-[#f9f8f5] p-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <span className="text-sm font-medium text-[#16191d]">{row.item}</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setChecklist((prev) =>
                              prev.map((c, i) => (i === idx ? { ...c, status: "OK", note: "" } : c))
                            )
                          }
                          className={`min-h-9 rounded border px-3 text-xs font-semibold ${
                            row.status === "OK"
                              ? "border-[#15803d] bg-[#15803d] text-white"
                              : "border-[#d8d5cc] bg-white text-[#4f5663]"
                          }`}
                        >
                          OK
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setChecklist((prev) =>
                              prev.map((c, i) => (i === idx ? { ...c, status: "ABNORMAL" } : c))
                            )
                          }
                          className={`min-h-9 rounded border px-3 text-xs font-semibold ${
                            row.status === "ABNORMAL"
                              ? "border-[#b91c1c] bg-[#b91c1c] text-white"
                              : "border-[#d8d5cc] bg-white text-[#4f5663]"
                          }`}
                        >
                          ABNORMAL
                        </button>
                      </div>
                    </div>
                    {row.status === "ABNORMAL" && (
                      <input
                        placeholder="Jelaskan temuan kerusakan (akan masuk ke Backlog)..."
                        value={row.note}
                        onChange={(e) =>
                          setChecklist((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, note: e.target.value } : c))
                          )
                        }
                        className="mt-2 min-h-10 w-full rounded border border-[#fca5a5] bg-white px-3 text-xs"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-11 w-full rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309] disabled:opacity-60"
            >
              {submitting ? "Menyimpan P2H..." : "Simpan Inspeksi P2H"}
            </button>
          </form>

          <aside className="rounded border border-[#d8d5cc] bg-white lg:col-span-5">
            <div className="border-b border-[#ebe9e2] px-4 py-3">
              <h2 className="text-sm font-bold text-[#16191d]">Riwayat P2H Terakhir</h2>
            </div>
            {inspections.length === 0 ? (
              <div className="p-5 text-sm text-[#4f5663]">Belum ada catatan P2H hari ini.</div>
            ) : (
              <div className="divide-y divide-[#ebe9e2]">
                {inspections.slice(0, 10).map((ins) => (
                  <div key={ins.id} className="px-4 py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#16191d]">
                        {ins.docNumber} ({ins.unit.code})
                      </span>
                      <StatusBadge status={ins.overallCondition} />
                    </div>
                    <div className="mt-1 text-[#4f5663]">
                      {ins.inspectorName} | {ins.shift} | HM: <span className="font-mono">{ins.hmReading}</span>
                      {ins.backlogs.length > 0 && (
                        <span className="ml-2 font-semibold text-[#b91c1c]">
                          ({ins.backlogs.length} Backlog)
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {!loading && !error && tab === "BACKLOG" && (
        <div className="rounded border border-[#d8d5cc] bg-white">
          {backlogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#4f5663]">
              Tidak ada temuan Backlog saat ini. Temuan abnormal dari P2H akan otomatis muncul di sini.
            </div>
          ) : (
            <div className="divide-y divide-[#ebe9e2]">
              {backlogs.map((bl) => (
                <div key={bl.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#16191d]">{bl.backlogNumber}</span>
                      <span className="font-mono text-xs font-semibold text-[#4f5663]">{bl.unit.code}</span>
                      <StatusBadge status={bl.priority} />
                      <StatusBadge status={bl.status} />
                    </div>
                    <div className="mt-1 text-sm font-semibold text-[#16191d]">{bl.title}</div>
                    {bl.description && <p className="mt-0.5 text-xs text-[#4f5663]">{bl.description}</p>}
                    <div className="mt-1 text-xs text-[#4f5663]">
                      Dilaporkan oleh: {bl.reportedBy}
                      {bl.p2h ? ` | Sumber: ${bl.p2h.docNumber}` : ""}
                      {bl.workOrder ? ` | WO: ${bl.workOrder.woNumber}` : ""}
                    </div>
                  </div>
                  {bl.status === "OPEN" && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleConvertBacklog(bl)}
                      className="min-h-10 shrink-0 rounded bg-[#d97706] px-4 text-xs font-semibold text-white hover:bg-[#b45309] disabled:opacity-60"
                    >
                      Konversi ke Work Order
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
