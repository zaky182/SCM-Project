"use client";

import React, { useCallback, useEffect, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";

interface UnitOption {
  id: string;
  code: string;
  name: string;
  model: string;
}

interface ComponentRow {
  id: string;
  serialNumber: string;
  name: string;
  componentType: string;
  componentHm: number;
  overhaulIntervalHm: number;
  status: string;
  notes: string | null;
  unit: { id: string; code: string; name: string } | null;
}

interface TyreRow {
  id: string;
  serialNumber: string;
  brand: string;
  size: string;
  position: string | null;
  treadDepthMm: number;
  totalHm: number;
  status: string;
  scrapReason: string | null;
  unit: { id: string; code: string; name: string } | null;
}

export default function PlantAssetsPage() {
  const [tab, setTab] = useState<"COMPONENT" | "TYRE">("COMPONENT");
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [components, setComponents] = useState<ComponentRow[]>([]);
  const [tyres, setTyres] = useState<TyreRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [showAddComp, setShowAddComp] = useState(false);
  const [compForm, setCompForm] = useState({
    serialNumber: "",
    name: "",
    componentType: "Engine",
    unitId: "",
    componentHm: "0",
    overhaulIntervalHm: "6000",
    notes: "",
  });

  const [showAddTyre, setShowAddTyre] = useState(false);
  const [tyreForm, setTyreForm] = useState({
    serialNumber: "",
    brand: "",
    size: "11.00-20",
    unitId: "",
    position: "FL",
    treadDepthMm: "20",
    totalHm: "0",
  });

  const [editComp, setEditComp] = useState<ComponentRow | null>(null);
  const [editCompForm, setEditCompForm] = useState({
    status: "INSTALLED",
    unitId: "",
    componentHm: "0",
    resetOverhaul: false,
  });

  const [editTyre, setEditTyre] = useState<TyreRow | null>(null);
  const [editTyreForm, setEditTyreForm] = useState({
    treadDepthMm: "20",
    totalHm: "0",
    status: "MOUNTED",
    position: "",
    scrapReason: "",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uRes, cRes, tRes] = await Promise.all([
        fetch("/api/units", { cache: "no-store" }),
        fetch("/api/components", { cache: "no-store" }),
        fetch("/api/tyres", { cache: "no-store" }),
      ]);
      const [uJson, cJson, tJson] = await Promise.all([uRes.json(), cRes.json(), tRes.json()]);
      if (!cRes.ok) throw new Error(cJson.error || "Gagal memuat data komponen.");
      if (uRes.ok) setUnits(uJson.data);
      setComponents(cJson.data);
      if (tRes.ok) setTyres(tJson.data);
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
    if (!editComp && !editTyre) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEditComp(null);
        setEditTyre(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editComp, editTyre]);

  async function handleCreateComp(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/components", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...compForm,
          unitId: compForm.unitId || null,
          componentHm: Number(compForm.componentHm || 0),
          overhaulIntervalHm: Number(compForm.overhaulIntervalHm || 6000),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menambah komponen.");
      setShowAddComp(false);
      setCompForm({ serialNumber: "", name: "", componentType: "Engine", unitId: "", componentHm: "0", overhaulIntervalHm: "6000", notes: "" });
      setFeedback({ type: "ok", text: `Komponen ${json.data.serialNumber} berhasil didaftarkan.` });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal menyimpan komponen." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateComp(e: React.FormEvent) {
    e.preventDefault();
    if (!editComp) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/components/${editComp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: editCompForm.status,
          unitId: editCompForm.unitId || null,
          componentHm: Number(editCompForm.componentHm),
          resetOverhaul: editCompForm.resetOverhaul,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memperbarui komponen.");
      setEditComp(null);
      setFeedback({ type: "ok", text: `Status komponen ${editComp.serialNumber} diperbarui.` });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal update komponen." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateTyre(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/tyres", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...tyreForm,
          unitId: tyreForm.unitId || null,
          treadDepthMm: Number(tyreForm.treadDepthMm),
          totalHm: Number(tyreForm.totalHm || 0),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mendaftarkan ban.");
      setShowAddTyre(false);
      setTyreForm({ serialNumber: "", brand: "", size: "11.00-20", unitId: "", position: "FL", treadDepthMm: "20", totalHm: "0" });
      setFeedback({ type: "ok", text: `Ban SN ${json.data.serialNumber} berhasil didaftarkan.` });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal menyimpan ban." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateTyre(e: React.FormEvent) {
    e.preventDefault();
    if (!editTyre) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/tyres/${editTyre.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          treadDepthMm: Number(editTyreForm.treadDepthMm),
          totalHm: Number(editTyreForm.totalHm),
          status: editTyreForm.status,
          position: editTyreForm.position || null,
          scrapReason: editTyreForm.scrapReason || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memperbarui ban.");
      setEditTyre(null);
      setFeedback({ type: "ok", text: `Data ban SN ${editTyre.serialNumber} diperbarui.` });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal update ban." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#d8d5cc] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
            Major Component (Overhaul) & Manajemen Tyre
          </h1>
          <p className="mt-1 text-sm text-[#4f5663]">
            Pantau umur komponen utama menuju jadwal overhaul (PCR) serta ketebalan alur & posisi ban per Serial Number.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFeedback(null);
            if (tab === "COMPONENT") setShowAddComp((v) => !v);
            else setShowAddTyre((v) => !v);
          }}
          className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309]"
        >
          {tab === "COMPONENT"
            ? showAddComp
              ? "Tutup Form"
              : "+ Registrasi Komponen"
            : showAddTyre
            ? "Tutup Form"
            : "+ Registrasi Ban (SN)"}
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

      <div className="flex flex-wrap gap-2" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "COMPONENT"}
          onClick={() => setTab("COMPONENT")}
          className={`min-h-11 rounded border px-4 text-sm font-semibold ${
            tab === "COMPONENT"
              ? "border-[#1c2229] bg-[#1c2229] text-white"
              : "border-[#d8d5cc] bg-white text-[#4f5663] hover:bg-[#ebe9e2]"
          }`}
        >
          Major Component / Overhaul ({components.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "TYRE"}
          onClick={() => setTab("TYRE")}
          className={`min-h-11 rounded border px-4 text-sm font-semibold ${
            tab === "TYRE"
              ? "border-[#1c2229] bg-[#1c2229] text-white"
              : "border-[#d8d5cc] bg-white text-[#4f5663] hover:bg-[#ebe9e2]"
          }`}
        >
          Tyre Management / SN ({tyres.length})
        </button>
      </div>

      {/* Form Tambah Komponen */}
      {showAddComp && tab === "COMPONENT" && (
        <form onSubmit={handleCreateComp} className="space-y-4 rounded border border-[#d8d5cc] bg-white p-5">
          <h2 className="text-base font-bold text-[#16191d]">Registrasi Major Component</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="c-sn" className="mb-1 block text-xs font-semibold">Serial Number Komponen *</label>
              <input id="c-sn" required placeholder="ENG-6D107-9912" value={compForm.serialNumber} onChange={(e) => setCompForm({ ...compForm, serialNumber: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="c-name" className="mb-1 block text-xs font-semibold">Nama Komponen *</label>
              <input id="c-name" required placeholder="Engine SAA6D107E-1" value={compForm.name} onChange={(e) => setCompForm({ ...compForm, name: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
            </div>
            <div>
              <label htmlFor="c-type" className="mb-1 block text-xs font-semibold">Tipe Komponen *</label>
              <select id="c-type" value={compForm.componentType} onChange={(e) => setCompForm({ ...compForm, componentType: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                <option value="Engine">Engine</option>
                <option value="Transmission">Transmission</option>
                <option value="Hydraulic Pump">Hydraulic Pump</option>
                <option value="Final Drive">Final Drive</option>
                <option value="Swing Motor">Swing Motor</option>
                <option value="Boom/Arm Cylinder">Boom/Arm Cylinder</option>
              </select>
            </div>
            <div>
              <label htmlFor="c-unit" className="mb-1 block text-xs font-semibold">Terpasang di Unit (Opsional)</label>
              <select id="c-unit" value={compForm.unitId} onChange={(e) => setCompForm({ ...compForm, unitId: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                <option value="">Spare / Workshop</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>{u.code} ({u.model})</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="c-hm" className="mb-1 block text-xs font-semibold">HM Komponen Saat Ini</label>
              <input id="c-hm" type="number" min="0" value={compForm.componentHm} onChange={(e) => setCompForm({ ...compForm, componentHm: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="c-int" className="mb-1 block text-xs font-semibold">Target Overhaul (HM)</label>
              <input id="c-int" type="number" min="100" value={compForm.overhaulIntervalHm} onChange={(e) => setCompForm({ ...compForm, overhaulIntervalHm: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAddComp(false)} className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm">Batal</button>
            <button type="submit" disabled={submitting} className="min-h-11 rounded bg-[#d97706] px-5 text-sm font-semibold text-white">Simpan Komponen</button>
          </div>
        </form>
      )}

      {/* Form Tambah Ban */}
      {showAddTyre && tab === "TYRE" && (
        <form onSubmit={handleCreateTyre} className="space-y-4 rounded border border-[#d8d5cc] bg-white p-5">
          <h2 className="text-base font-bold text-[#16191d]">Registrasi Ban (Tyre SN)</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="t-sn" className="mb-1 block text-xs font-semibold">Serial Number Ban *</label>
              <input id="t-sn" required placeholder="TYR-BS-26011" value={tyreForm.serialNumber} onChange={(e) => setTyreForm({ ...tyreForm, serialNumber: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="t-brand" className="mb-1 block text-xs font-semibold">Merek *</label>
              <input id="t-brand" required placeholder="Bridgestone / Michelin" value={tyreForm.brand} onChange={(e) => setTyreForm({ ...tyreForm, brand: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
            </div>
            <div>
              <label htmlFor="t-size" className="mb-1 block text-xs font-semibold">Ukuran *</label>
              <input id="t-size" required placeholder="11.00-20 / 29.5R25" value={tyreForm.size} onChange={(e) => setTyreForm({ ...tyreForm, size: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="t-unit" className="mb-1 block text-xs font-semibold">Terpasang di Unit</label>
              <select id="t-unit" value={tyreForm.unitId} onChange={(e) => setTyreForm({ ...tyreForm, unitId: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                <option value="">Stok Spare Ban</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>{u.code} ({u.model})</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="t-pos" className="mb-1 block text-xs font-semibold">Posisi Roda</label>
              <select id="t-pos" value={tyreForm.position} onChange={(e) => setTyreForm({ ...tyreForm, position: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 font-mono text-sm">
                <option value="FL">FL (Front Left)</option>
                <option value="FR">FR (Front Right)</option>
                <option value="RLO">RLO (Rear Left Outer)</option>
                <option value="RLI">RLI (Rear Left Inner)</option>
                <option value="RRO">RRO (Rear Right Outer)</option>
                <option value="RRI">RRI (Rear Right Inner)</option>
              </select>
            </div>
            <div>
              <label htmlFor="t-td" className="mb-1 block text-xs font-semibold">Tread Depth (mm)</label>
              <input id="t-td" type="number" step="0.5" min="0" value={tyreForm.treadDepthMm} onChange={(e) => setTyreForm({ ...tyreForm, treadDepthMm: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="t-hm" className="mb-1 block text-xs font-semibold">Akumulasi HM Ban</label>
              <input id="t-hm" type="number" min="0" value={tyreForm.totalHm} onChange={(e) => setTyreForm({ ...tyreForm, totalHm: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAddTyre(false)} className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm">Batal</button>
            <button type="submit" disabled={submitting} className="min-h-11 rounded bg-[#d97706] px-5 text-sm font-semibold text-white">Simpan Ban</button>
          </div>
        </form>
      )}

      {loading && (
        <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
          Memuat data komponen utama dan ban...
        </div>
      )}

      {!loading && error && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-5 text-[#7f1d1d]">
          <p className="text-sm font-semibold">{error}</p>
        </div>
      )}

      {/* TAB KOMPONEN */}
      {!loading && !error && tab === "COMPONENT" && (
        <div className="overflow-x-auto rounded border border-[#d8d5cc] bg-white">
          {components.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#4f5663]">
              Belum ada Major Component terdaftar. Daftarkan Engine, Transmission, atau Hydraulic Pump untuk memantau jadwal overhaul.
            </div>
          ) : (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-[#d8d5cc] bg-[#f9f8f5] text-xs uppercase text-[#4f5663]">
                <tr>
                  <th className="px-4 py-3 font-semibold">SN & Komponen</th>
                  <th className="px-4 py-3 font-semibold">Unit</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Umur HM / Target Overhaul</th>
                  <th className="px-4 py-3 text-right font-semibold">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe9e2]">
                {components.map((c) => {
                  const pct = Math.min(100, Math.round((c.componentHm / c.overhaulIntervalHm) * 100));
                  return (
                    <tr key={c.id} className="hover:bg-[#faf9f6]">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-[#16191d]">{c.serialNumber}</div>
                        <div className="text-xs text-[#4f5663]">{c.name} ({c.componentType})</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{c.unit?.code ?? "WORKSHOP"}</td>
                      <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <div className={pct >= 90 ? "font-bold text-[#b91c1c]" : "text-[#16191d]"}>
                          {c.componentHm.toLocaleString("id-ID")} / {c.overhaulIntervalHm.toLocaleString("id-ID")} HM ({pct}%)
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditComp(c);
                            setEditCompForm({
                              status: c.status,
                              unitId: c.unit?.id ?? "",
                              componentHm: String(c.componentHm),
                              resetOverhaul: false,
                            });
                          }}
                          className="min-h-10 rounded border border-[#1c2229] px-3 text-xs font-semibold hover:bg-[#ebe9e2]"
                        >
                          Update / Overhaul
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* TAB TYRE */}
      {!loading && !error && tab === "TYRE" && (
        <div className="overflow-x-auto rounded border border-[#d8d5cc] bg-white">
          {tyres.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#4f5663]">
              Belum ada ban terdaftar. Registrasikan Serial Number ban untuk melacak posisi roda dan ketebalan alur (tread depth).
            </div>
          ) : (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-[#d8d5cc] bg-[#f9f8f5] text-xs uppercase text-[#4f5663]">
                <tr>
                  <th className="px-4 py-3 font-semibold">SN & Merek</th>
                  <th className="px-4 py-3 font-semibold">Unit & Posisi</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Tread Depth</th>
                  <th className="px-4 py-3 text-right font-semibold">Total HM</th>
                  <th className="px-4 py-3 text-right font-semibold">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe9e2]">
                {tyres.map((t) => (
                  <tr key={t.id} className="hover:bg-[#faf9f6]">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-[#16191d]">{t.serialNumber}</div>
                      <div className="text-xs text-[#4f5663]">{t.brand} | {t.size}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {t.unit ? `${t.unit.code} [${t.position ?? "-"}]` : "SPARE / NON-UNIT"}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={t.status} /></td>
                    <td className={`px-4 py-3 text-right font-mono font-bold tabular-nums ${t.treadDepthMm <= 5 ? "text-[#b91c1c]" : "text-[#16191d]"}`}>
                      {t.treadDepthMm} mm
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{t.totalHm} HM</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setEditTyre(t);
                          setEditTyreForm({
                            treadDepthMm: String(t.treadDepthMm),
                            totalHm: String(t.totalHm),
                            status: t.status,
                            position: t.position ?? "",
                            scrapReason: t.scrapReason ?? "",
                          });
                        }}
                        className="min-h-10 rounded border border-[#1c2229] px-3 text-xs font-semibold hover:bg-[#ebe9e2]"
                      >
                        Inspeksi / Rotasi
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Modal Update Komponen */}
      {editComp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="uc-title">
          <form onSubmit={handleUpdateComp} className="w-full max-w-md rounded border border-[#d8d5cc] bg-white p-5">
            <h2 id="uc-title" className="text-base font-bold text-[#16191d]">
              Update Komponen: <span className="font-mono">{editComp.serialNumber}</span>
            </h2>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="uc-st" className="mb-1 block text-xs font-semibold">Status</label>
                <select id="uc-st" value={editCompForm.status} onChange={(e) => setEditCompForm({ ...editCompForm, status: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                  <option value="INSTALLED">Terpasang</option>
                  <option value="IN_WORKSHOP">Di Workshop</option>
                  <option value="REBUILDING">Sedang Rebuild / Overhaul</option>
                  <option value="SPARE_READY">Spare Ready</option>
                  <option value="SCRAPPED">Scrap</option>
                </select>
              </div>
              <div>
                <label htmlFor="uc-unit" className="mb-1 block text-xs font-semibold">Unit Terpasang (Swap)</label>
                <select id="uc-unit" value={editCompForm.unitId} onChange={(e) => setEditCompForm({ ...editCompForm, unitId: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                  <option value="">Lepas dari unit</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>{u.code} ({u.model})</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="uc-hm" className="mb-1 block text-xs font-semibold">HM Komponen</label>
                <input id="uc-hm" type="number" min="0" value={editCompForm.componentHm} onChange={(e) => setEditCompForm({ ...editCompForm, componentHm: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#15803d]">
                <input type="checkbox" checked={editCompForm.resetOverhaul} onChange={(e) => setEditCompForm({ ...editCompForm, resetOverhaul: e.target.checked })} className="h-4 w-4" />
                Tandai Selesai Overhaul (Reset HM komponen ke 0)
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setEditComp(null)} className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm">Batal</button>
              <button type="submit" disabled={submitting} className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white">Simpan</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Update Tyre */}
      {editTyre && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="ut-title">
          <form onSubmit={handleUpdateTyre} className="w-full max-w-md rounded border border-[#d8d5cc] bg-white p-5">
            <h2 id="ut-title" className="text-base font-bold text-[#16191d]">
              Inspeksi / Status Ban: <span className="font-mono">{editTyre.serialNumber}</span>
            </h2>
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="ut-td" className="mb-1 block text-xs font-semibold">Tread Depth (mm)</label>
                  <input id="ut-td" type="number" step="0.5" min="0" value={editTyreForm.treadDepthMm} onChange={(e) => setEditTyreForm({ ...editTyreForm, treadDepthMm: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
                </div>
                <div>
                  <label htmlFor="ut-hm" className="mb-1 block text-xs font-semibold">Total HM</label>
                  <input id="ut-hm" type="number" min="0" value={editTyreForm.totalHm} onChange={(e) => setEditTyreForm({ ...editTyreForm, totalHm: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="ut-st" className="mb-1 block text-xs font-semibold">Status Ban</label>
                  <select id="ut-st" value={editTyreForm.status} onChange={(e) => setEditTyreForm({ ...editTyreForm, status: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                    <option value="MOUNTED">Terpasang</option>
                    <option value="SPARE">Spare</option>
                    <option value="RETREAD">Vulkanisir</option>
                    <option value="SCRAP">Scrap</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ut-pos" className="mb-1 block text-xs font-semibold">Posisi Roda</label>
                  <input id="ut-pos" placeholder="FL / RLO" value={editTyreForm.position} onChange={(e) => setEditTyreForm({ ...editTyreForm, position: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
                </div>
              </div>
              {editTyreForm.status === "SCRAP" && (
                <div>
                  <label htmlFor="ut-sr" className="mb-1 block text-xs font-semibold">Penyebab Scrap</label>
                  <input id="ut-sr" placeholder="Sidewall cut / botak / pecah" value={editTyreForm.scrapReason} onChange={(e) => setEditTyreForm({ ...editTyreForm, scrapReason: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
                </div>
              )}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setEditTyre(null)} className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm">Batal</button>
              <button type="submit" disabled={submitting} className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white">Simpan</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
