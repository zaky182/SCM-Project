"use client";

import React, { useCallback, useEffect, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import { ImportExcelModal } from "@/components/ImportExcelModal";

interface UnitRow {
  id: string;
  code: string;
  name: string;
  model: string;
  category: string;
  serialNumber: string | null;
  status: string;
  currentHm: number;
  currentKm: number;
  nextPmHm: number | null;
  _count: { workOrders: number };
}

export default function UnitsPage() {
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [hmTarget, setHmTarget] = useState<UnitRow | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState<string | null>(null);

  const [newUnit, setNewUnit] = useState({
    code: "",
    name: "",
    model: "",
    category: "Excavator",
    serialNumber: "",
    currentHm: "0",
    currentKm: "0",
    nextPmHm: "",
  });

  const [hmForm, setHmForm] = useState({
    hmValue: "",
    kmValue: "",
    recordedBy: "",
    notes: "",
    allowMeterReset: false,
  });

  const loadUnits = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/units", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat Master Unit.");
      setUnits(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUnits();
  }, [loadUnits]);

  useEffect(() => {
    if (!hmTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setHmTarget(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hmTarget]);

  async function handleCreateUnit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormMsg(null);
    try {
      const res = await fetch("/api/units", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newUnit,
          currentHm: Number(newUnit.currentHm || 0),
          currentKm: Number(newUnit.currentKm || 0),
          nextPmHm: newUnit.nextPmHm ? Number(newUnit.nextPmHm) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan unit.");
      setShowAdd(false);
      setNewUnit({
        code: "",
        name: "",
        model: "",
        category: "Excavator",
        serialNumber: "",
        currentHm: "0",
        currentKm: "0",
        nextPmHm: "",
      });
      await loadUnits();
    } catch (err) {
      setFormMsg(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitHm(e: React.FormEvent) {
    e.preventDefault();
    if (!hmTarget) return;
    setSubmitting(true);
    setFormMsg(null);
    try {
      const res = await fetch(`/api/units/${hmTarget.id}/hm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hmValue: Number(hmForm.hmValue),
          kmValue: hmForm.kmValue ? Number(hmForm.kmValue) : null,
          recordedBy: hmForm.recordedBy,
          notes: hmForm.notes,
          allowMeterReset: hmForm.allowMeterReset,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memperbarui HM.");
      setHmTarget(null);
      setHmForm({ hmValue: "", kmValue: "", recordedBy: "", notes: "", allowMeterReset: false });
      await loadUnits();
    } catch (err) {
      setFormMsg(err instanceof Error ? err.message : "Gagal menyimpan HM.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#d8d5cc] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
            Master Unit & Pencatatan HM/KM
          </h1>
          <p className="mt-1 text-sm text-[#4f5663]">
            Daftar alat berat aktif, status operasional, dan pembaruan hourmeter harian.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowImport(true)}
            className="min-h-11 rounded border border-[#1c2229] bg-white px-4 text-sm font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
          >
            Import Excel
          </button>
          <button
            type="button"
            onClick={() => {
              setFormMsg(null);
              setShowAdd((v) => !v);
            }}
            className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309]"
          >
            {showAdd ? "Tutup Form" : "Tambah Unit Baru"}
          </button>
        </div>
      </div>

      {showAdd && (
        <form onSubmit={handleCreateUnit} className="rounded border border-[#d8d5cc] bg-white p-5">
          <h2 className="mb-4 text-base font-bold text-[#16191d]">Registrasi Unit Alat Berat</h2>
          {formMsg && (
            <div className="mb-4 rounded border border-[#fca5a5] bg-[#fee2e2] p-3 text-sm text-[#7f1d1d]">
              {formMsg}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="u-code" className="mb-1 block text-xs font-semibold text-[#16191d]">
                Kode Unit *
              </label>
              <input
                id="u-code"
                required
                placeholder="EX-01"
                value={newUnit.code}
                onChange={(e) => setNewUnit({ ...newUnit, code: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="u-name" className="mb-1 block text-xs font-semibold text-[#16191d]">
                Nama Unit *
              </label>
              <input
                id="u-name"
                required
                placeholder="Excavator PC200-8 #01"
                value={newUnit.name}
                onChange={(e) => setNewUnit({ ...newUnit, name: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="u-model" className="mb-1 block text-xs font-semibold text-[#16191d]">
                Model *
              </label>
              <input
                id="u-model"
                required
                placeholder="Komatsu PC200-8"
                value={newUnit.model}
                onChange={(e) => setNewUnit({ ...newUnit, model: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="u-cat" className="mb-1 block text-xs font-semibold text-[#16191d]">
                Kategori *
              </label>
              <select
                id="u-cat"
                value={newUnit.category}
                onChange={(e) => setNewUnit({ ...newUnit, category: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm"
              >
                <option value="Excavator">Excavator</option>
                <option value="Dump Truck">Dump Truck</option>
                <option value="Dozer">Dozer</option>
                <option value="Wheel Loader">Wheel Loader</option>
                <option value="Motor Grader">Motor Grader</option>
                <option value="Support Vehicle">Support Vehicle</option>
              </select>
            </div>
            <div>
              <label htmlFor="u-sn" className="mb-1 block text-xs font-semibold text-[#16191d]">
                Serial Number
              </label>
              <input
                id="u-sn"
                placeholder="Nomor rangka / SN"
                value={newUnit.serialNumber}
                onChange={(e) => setNewUnit({ ...newUnit, serialNumber: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="u-hm" className="mb-1 block text-xs font-semibold text-[#16191d]">
                HM Awal
              </label>
              <input
                id="u-hm"
                type="number"
                step="0.1"
                min="0"
                value={newUnit.currentHm}
                onChange={(e) => setNewUnit({ ...newUnit, currentHm: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="u-km" className="mb-1 block text-xs font-semibold text-[#16191d]">
                KM Awal
              </label>
              <input
                id="u-km"
                type="number"
                step="0.1"
                min="0"
                value={newUnit.currentKm}
                onChange={(e) => setNewUnit({ ...newUnit, currentKm: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="u-pm" className="mb-1 block text-xs font-semibold text-[#16191d]">
                Target Next PM (HM)
              </label>
              <input
                id="u-pm"
                type="number"
                step="1"
                min="0"
                placeholder="Misal: 4500"
                value={newUnit.nextPmHm}
                onChange={(e) => setNewUnit({ ...newUnit, nextPmHm: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm font-medium text-[#16191d] hover:bg-[#f4f3ef]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-11 rounded bg-[#d97706] px-5 text-sm font-semibold text-white hover:bg-[#b45309] disabled:opacity-60"
            >
              {submitting ? "Menyimpan..." : "Simpan Unit"}
            </button>
          </div>
        </form>
      )}

      {loading && (
        <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
          Memuat daftar unit alat berat...
        </div>
      )}

      {!loading && error && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-5 text-[#7f1d1d]">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={loadUnits}
            className="mt-3 min-h-11 rounded bg-[#7f1d1d] px-4 text-sm font-semibold text-white"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {!loading && !error && units.length === 0 && (
        <div className="rounded border border-[#d8d5cc] bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#16191d]">Belum ada unit terdaftar</p>
          <p className="mt-1 text-sm text-[#4f5663]">
            Tambahkan unit alat berat pertama agar Dept. Plant dapat mencatat HM/KM dan membuka Work Order.
          </p>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="mt-4 min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309]"
          >
            Tambah Unit Pertama
          </button>
        </div>
      )}

      {!loading && !error && units.length > 0 && (
        <div className="overflow-x-auto rounded border border-[#d8d5cc] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#d8d5cc] bg-[#f9f8f5] text-xs uppercase text-[#4f5663]">
              <tr>
                <th className="px-4 py-3 font-semibold">Kode Unit</th>
                <th className="px-4 py-3 font-semibold">Model & Kategori</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">HM Saat Ini</th>
                <th className="px-4 py-3 text-right font-semibold">Next PM (HM)</th>
                <th className="px-4 py-3 text-center font-semibold">WO Aktif</th>
                <th className="px-4 py-3 text-right font-semibold">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebe9e2]">
              {units.map((u) => {
                const pmRemaining = u.nextPmHm !== null ? u.nextPmHm - u.currentHm : null;
                return (
                  <tr key={u.id} className="hover:bg-[#faf9f6]">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-[#16191d]">{u.code}</div>
                      <div className="text-xs text-[#4f5663]">{u.name}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#16191d]">{u.model}</div>
                      <div className="text-xs text-[#4f5663]">{u.category}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.status} />
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#16191d]">
                      {u.currentHm.toLocaleString("id-ID")} HM
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {u.nextPmHm !== null ? (
                        <div>
                          <div>{u.nextPmHm.toLocaleString("id-ID")} HM</div>
                          {pmRemaining !== null && pmRemaining <= 50 && (
                            <div className="text-xs font-semibold text-[#b45309]">
                              Sisa {pmRemaining} HM
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-[#4f5663]">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-mono tabular-nums">
                      {u._count.workOrders}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setFormMsg(null);
                          setHmTarget(u);
                          setHmForm({
                            hmValue: String(u.currentHm),
                            kmValue: u.currentKm ? String(u.currentKm) : "",
                            recordedBy: "",
                            notes: "",
                            allowMeterReset: false,
                          });
                        }}
                        className="min-h-10 rounded border border-[#1c2229] px-3 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
                      >
                        Update HM/KM
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Input HM/KM */}
      {hmTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hm-modal-title"
        >
          <form onSubmit={handleSubmitHm} className="w-full max-w-md rounded border border-[#d8d5cc] bg-white p-5">
            <h2 id="hm-modal-title" className="text-base font-bold text-[#16191d]">
              Update HM/KM: <span className="font-mono">{hmTarget.code}</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#4f5663]">
              HM terakhir tercatat: <strong className="font-mono">{hmTarget.currentHm} HM</strong>
            </p>

            {formMsg && (
              <div className="mt-3 rounded border border-[#fca5a5] bg-[#fee2e2] p-3 text-xs text-[#7f1d1d]">
                {formMsg}
              </div>
            )}

            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="hm-val" className="mb-1 block text-xs font-semibold text-[#16191d]">
                  Nilai HM Baru *
                </label>
                <input
                  id="hm-val"
                  type="number"
                  step="0.1"
                  required
                  value={hmForm.hmValue}
                  onChange={(e) => setHmForm({ ...hmForm, hmValue: e.target.value })}
                  className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="km-val" className="mb-1 block text-xs font-semibold text-[#16191d]">
                  Nilai KM Baru (Opsional)
                </label>
                <input
                  id="km-val"
                  type="number"
                  step="0.1"
                  value={hmForm.kmValue}
                  onChange={(e) => setHmForm({ ...hmForm, kmValue: e.target.value })}
                  className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="hm-by" className="mb-1 block text-xs font-semibold text-[#16191d]">
                  Dicatat Oleh (Operator / Admin Plant) *
                </label>
                <input
                  id="hm-by"
                  required
                  placeholder="Nama pencatat"
                  value={hmForm.recordedBy}
                  onChange={(e) => setHmForm({ ...hmForm, recordedBy: e.target.value })}
                  className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="hm-notes" className="mb-1 block text-xs font-semibold text-[#16191d]">
                  Catatan
                </label>
                <input
                  id="hm-notes"
                  placeholder="Shift 1 / cek pagi"
                  value={hmForm.notes}
                  onChange={(e) => setHmForm({ ...hmForm, notes: e.target.value })}
                  className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#4f5663]">
                <input
                  type="checkbox"
                  checked={hmForm.allowMeterReset}
                  onChange={(e) => setHmForm({ ...hmForm, allowMeterReset: e.target.checked })}
                  className="h-4 w-4"
                />
                Izinkan nilai HM lebih kecil (hanya jika hourmeter diganti)
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setHmTarget(null)}
                className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm font-medium text-[#16191d]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309] disabled:opacity-60"
              >
                {submitting ? "Menyimpan..." : "Simpan Log HM"}
              </button>
            </div>
          </form>
        </div>
      )}
      {showImport && (
        <ImportExcelModal
          title="Import / Update Master Unit & HM dari Excel"
          description="Unit dengan kode_unit baru akan dibuat otomatis. Unit yang sudah ada akan diperbarui datanya dan perubahan HM otomatis tercatat di Log HM."
          templateUrl="/api/import/template?type=units"
          importUrl="/api/import/units"
          onSuccess={loadUnits}
          onClose={() => setShowImport(false)}
        />
      )}
    </div>
  );
}
