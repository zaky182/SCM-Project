"use client";

import React, { useCallback, useEffect, useState } from "react";

interface UnitOption {
  id: string;
  code: string;
  name: string;
  model: string;
  currentHm: number;
  nextPmHm: number | null;
}

interface PartOption {
  id: string;
  partNumber: string;
  name: string;
  uom: string;
}

interface PmTemplateRow {
  id: string;
  code: string;
  name: string;
  unitModel: string;
  intervalHm: number;
  description: string | null;
  items: Array<{
    id: string;
    qtyRequired: number;
    part: {
      id: string;
      partNumber: string;
      name: string;
      uom: string;
      stock: { qtyOnHand: number; qtyReserved: number } | null;
    };
  }>;
}

export default function PmSchedulePage() {
  const [templates, setTemplates] = useState<PmTemplateRow[]>([]);
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [parts, setParts] = useState<PartOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [tplForm, setTplForm] = useState({
    code: "",
    name: "",
    unitModel: "",
    intervalHm: "250",
    description: "",
  });
  const [kitItems, setKitItems] = useState<Array<{ partId: string; qtyRequired: string }>>([
    { partId: "", qtyRequired: "1" },
  ]);

  const [genTarget, setGenTarget] = useState<PmTemplateRow | null>(null);
  const [genForm, setGenForm] = useState({ unitId: "", openedBy: "", assignedMechanic: "" });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [tRes, uRes, pRes] = await Promise.all([
        fetch("/api/pm-templates", { cache: "no-store" }),
        fetch("/api/units", { cache: "no-store" }),
        fetch("/api/parts", { cache: "no-store" }),
      ]);
      const [tJson, uJson, pJson] = await Promise.all([tRes.json(), uRes.json(), pRes.json()]);
      if (!tRes.ok) throw new Error(tJson.error || "Gagal memuat Template PM.");
      setTemplates(tJson.data);
      if (uRes.ok) setUnits(uJson.data);
      if (pRes.ok) setParts(pJson.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!genTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setGenTarget(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [genTarget]);

  async function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const validItems = kitItems
        .filter((i) => i.partId)
        .map((i) => ({ partId: i.partId, qtyRequired: Number(i.qtyRequired) }));

      const res = await fetch("/api/pm-templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...tplForm,
          intervalHm: Number(tplForm.intervalHm),
          items: validItems,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal membuat Template PM.");
      setShowAdd(false);
      setTplForm({ code: "", name: "", unitModel: "", intervalHm: "250", description: "" });
      setKitItems([{ partId: "", qtyRequired: "1" }]);
      setFeedback({ type: "ok", text: `Template PM ${json.data.code} berhasil dibuat.` });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal menyimpan template." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGenerateWo(e: React.FormEvent) {
    e.preventDefault();
    if (!genTarget) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/pm-templates/${genTarget.id}/generate-wo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(genForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menerbitkan WO PM.");
      setGenTarget(null);
      setGenForm({ unitId: "", openedBy: "", assignedMechanic: "" });
      setFeedback({
        type: "ok",
        text: `WO PM ${json.data.wo.woNumber} terbit${
          json.data.mr ? ` beserta MR Part Kit ${json.data.mr.mrNumber}` : ""
        }.${json.data.hasIndent ? " Sebagian part masuk status INDENT." : " Semua part ter-reserve."}`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal generate WO PM." });
    } finally {
      setSubmitting(false);
    }
  }

  const pmDueUnits = units.filter((u) => u.nextPmHm !== null && u.nextPmHm - u.currentHm <= 50);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#d8d5cc] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
            Preventive Maintenance (PM) & Template Part Kit
          </h1>
          <p className="mt-1 text-sm text-[#4f5663]">
            Definisikan paket servis berkala (250/500/1000 HM) dan terbitkan WO + MR Part Kit dalam satu klik.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309]"
        >
          {showAdd ? "Tutup Form" : "+ Buat Template PM"}
        </button>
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

      {/* Unit yang Mendekati Batas PM */}
      {pmDueUnits.length > 0 && (
        <section className="rounded border border-[#fcd34d] bg-[#fef3c7] p-4">
          <h2 className="text-sm font-bold text-[#78350f]">
            {pmDueUnits.length} Unit Mendekati / Melewati Jadwal PM (H-50 HM)
          </h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {pmDueUnits.map((u) => (
              <span key={u.id} className="rounded border border-[#f59e0b] bg-white px-2.5 py-1 font-mono text-xs text-[#16191d]">
                <strong>{u.code}</strong> ({u.currentHm} / {u.nextPmHm} HM)
              </span>
            ))}
          </div>
        </section>
      )}

      {showAdd && (
        <form onSubmit={handleCreateTemplate} className="space-y-4 rounded border border-[#d8d5cc] bg-white p-5">
          <h2 className="text-base font-bold text-[#16191d]">Buat Template PM & Part Kit</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="pm-code" className="mb-1 block text-xs font-semibold">Kode Template *</label>
              <input id="pm-code" required placeholder="PM250-PC200" value={tplForm.code} onChange={(e) => setTplForm({ ...tplForm, code: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="pm-name" className="mb-1 block text-xs font-semibold">Nama Paket PM *</label>
              <input id="pm-name" required placeholder="Service Berkala PM 250 HM" value={tplForm.name} onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
            </div>
            <div>
              <label htmlFor="pm-model" className="mb-1 block text-xs font-semibold">Model Unit *</label>
              <input id="pm-model" required placeholder="Komatsu PC200-8" value={tplForm.unitModel} onChange={(e) => setTplForm({ ...tplForm, unitModel: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
            </div>
            <div>
              <label htmlFor="pm-int" className="mb-1 block text-xs font-semibold">Interval (HM) *</label>
              <input id="pm-int" type="number" min="50" required value={tplForm.intervalHm} onChange={(e) => setTplForm({ ...tplForm, intervalHm: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
          </div>

          <div className="border-t border-[#ebe9e2] pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-[#4f5663]">Daftar Part Kit Standar</span>
              <button
                type="button"
                onClick={() => setKitItems((prev) => [...prev, { partId: "", qtyRequired: "1" }])}
                className="min-h-9 rounded border border-[#1c2229] px-3 text-xs font-semibold"
              >
                + Tambah Baris Part
              </button>
            </div>
            <div className="space-y-2">
              {kitItems.map((row, idx) => (
                <div key={idx} className="flex flex-col gap-2 sm:flex-row">
                  <select
                    aria-label={`Spare part baris ${idx + 1}`}
                    value={row.partId}
                    onChange={(e) =>
                      setKitItems((prev) => prev.map((it, i) => (i === idx ? { ...it, partId: e.target.value } : it)))
                    }
                    className="min-h-11 flex-1 rounded border border-[#d8d5cc] bg-white px-3 text-sm"
                  >
                    <option value="">Pilih spare part...</option>
                    {parts.map((p) => (
                      <option key={p.id} value={p.id}>{p.partNumber} | {p.name} ({p.uom})</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    aria-label={`Qty baris ${idx + 1}`}
                    value={row.qtyRequired}
                    onChange={(e) =>
                      setKitItems((prev) => prev.map((it, i) => (i === idx ? { ...it, qtyRequired: e.target.value } : it)))
                    }
                    className="min-h-11 w-28 rounded border border-[#d8d5cc] px-3 font-mono text-sm"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm">Batal</button>
            <button type="submit" disabled={submitting} className="min-h-11 rounded bg-[#d97706] px-5 text-sm font-semibold text-white">Simpan Template PM</button>
          </div>
        </form>
      )}

      {loading && (
        <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
          Memuat daftar Template PM...
        </div>
      )}

      {!loading && error && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-5 text-[#7f1d1d]">
          <p className="text-sm font-semibold">{error}</p>
        </div>
      )}

      {!loading && !error && templates.length === 0 && (
        <div className="rounded border border-[#d8d5cc] bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#16191d]">Belum ada Template PM</p>
          <p className="mt-1 text-sm text-[#4f5663]">
            Buat template PM (misal PM 250 HM) beserta daftar filter/oli standarnya agar penerbitan WO PM & MR otomatis.
          </p>
        </div>
      )}

      {!loading && !error && templates.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {templates.map((tpl) => (
            <article key={tpl.id} className="flex flex-col justify-between rounded border border-[#d8d5cc] bg-white p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#b45309]">{tpl.code}</span>
                    <h2 className="text-base font-bold text-[#16191d]">{tpl.name}</h2>
                    <p className="text-xs text-[#4f5663]">
                      Model: {tpl.unitModel} | Interval: <span className="font-mono font-semibold">{tpl.intervalHm} HM</span>
                    </p>
                  </div>
                </div>
                <div className="mt-3 border-t border-[#ebe9e2] pt-3">
                  <div className="mb-1.5 text-xs font-semibold uppercase text-[#4f5663]">Part Kit ({tpl.items.length} item)</div>
                  {tpl.items.length === 0 ? (
                    <div className="text-xs text-[#4f5663]">Tidak ada part kit standar.</div>
                  ) : (
                    <ul className="space-y-1 text-xs">
                      {tpl.items.map((it) => {
                        const avail = (it.part.stock?.qtyOnHand ?? 0) - (it.part.stock?.qtyReserved ?? 0);
                        return (
                          <li key={it.id} className="flex justify-between gap-2">
                            <span className="truncate">
                              <strong className="font-mono">{it.part.partNumber}</strong> {it.part.name}
                            </span>
                            <span className="shrink-0 font-mono tabular-nums">
                              Butuh: {it.qtyRequired} (Avail: <strong className={avail < it.qtyRequired ? "text-[#b91c1c]" : "text-[#15803d]"}>{avail}</strong>)
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-[#ebe9e2]">
                <button
                  type="button"
                  onClick={() => setGenTarget(tpl)}
                  className="min-h-10 w-full rounded bg-[#1c2229] px-4 text-xs font-semibold text-white hover:bg-[#27303a]"
                >
                  Terbitkan WO PM + MR Part Kit
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {genTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="gen-pm-title">
          <form onSubmit={handleGenerateWo} className="w-full max-w-md rounded border border-[#d8d5cc] bg-white p-5">
            <h2 id="gen-pm-title" className="text-base font-bold text-[#16191d]">
              Terbitkan WO PM: <span className="font-mono">{genTarget.code}</span>
            </h2>
            <p className="mt-1 text-xs text-[#4f5663]">
              Sistem otomatis membuat WO PM, memesan & me-reserve Part Kit di gudang, dan memajukan jadwal Next PM unit.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="g-unit" className="mb-1 block text-xs font-semibold">Pilih Unit *</label>
                <select id="g-unit" required value={genForm.unitId} onChange={(e) => setGenForm({ ...genForm, unitId: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                  <option value="">Pilih unit...</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>{u.code} ({u.model}) - {u.currentHm} HM</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="g-by" className="mb-1 block text-xs font-semibold">Plant Planner *</label>
                <input id="g-by" required placeholder="Nama planner" value={genForm.openedBy} onChange={(e) => setGenForm({ ...genForm, openedBy: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
              </div>
              <div>
                <label htmlFor="g-mech" className="mb-1 block text-xs font-semibold">Mekanik (Opsional)</label>
                <input id="g-mech" placeholder="Nama mekanik" value={genForm.assignedMechanic} onChange={(e) => setGenForm({ ...genForm, assignedMechanic: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setGenTarget(null)} className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm">Batal</button>
              <button type="submit" disabled={submitting} className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white">
                {submitting ? "Memproses..." : "Terbitkan WO & MR"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
