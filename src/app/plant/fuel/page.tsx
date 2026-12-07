"use client";

import React, { useCallback, useEffect, useState } from "react";

interface UnitOption {
  id: string;
  code: string;
  name: string;
  model: string;
  currentHm: number;
}

interface FuelLogRow {
  id: string;
  docNumber: string;
  fluidType: string;
  liters: number;
  hmReading: number;
  hmDelta: number | null;
  fuelRatio: number | null;
  filledBy: string;
  notes: string | null;
  filledAt: string;
  unit: { code: string; name: string };
}

interface RatioSummaryRow {
  unitCode: string;
  unitName: string;
  totalLiters: number;
  totalHmDelta: number;
  fills: number;
  avgRatio: number | null;
}

export default function FuelLubricantPage() {
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [logs, setLogs] = useState<FuelLogRow[]>([]);
  const [ratioSummary, setRatioSummary] = useState<RatioSummaryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    unitId: "",
    fluidType: "SOLAR",
    liters: "",
    hmReading: "",
    filledBy: "",
    notes: "",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uRes, fRes] = await Promise.all([
        fetch("/api/units", { cache: "no-store" }),
        fetch("/api/fuel-logs", { cache: "no-store" }),
      ]);
      const [uJson, fJson] = await Promise.all([uRes.json(), fRes.json()]);
      if (!fRes.ok) throw new Error(fJson.error || "Gagal memuat log Fuel & Lubricant.");
      if (uRes.ok) setUnits(uJson.data);
      setLogs(fJson.data);
      setRatioSummary(fJson.ratioSummary ?? []);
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
    const found = units.find((u) => u.id === unitId);
    setForm((prev) => ({
      ...prev,
      unitId,
      hmReading: found ? String(found.currentHm) : "",
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/fuel-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          liters: Number(form.liters),
          hmReading: Number(form.hmReading),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan log pengisian.");
      setFeedback({
        type: "ok",
        text: `Pengisian ${json.data.docNumber} tercatat.${
          json.data.fuelRatio ? ` Fuel Ratio: ${json.data.fuelRatio} L/HM.` : ""
        }`,
      });
      setForm({ unitId: "", fluidType: "SOLAR", liters: "", hmReading: "", filledBy: "", notes: "" });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal menyimpan." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[#d8d5cc] pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
          Fuel & Lubricant Tracking (BBM & Oli)
        </h1>
        <p className="mt-1 text-sm text-[#4f5663]">
          Catat pengisian Solar dan pelumas per unit untuk memantau Fuel Ratio (Liter/HM) serta mendeteksi kebocoran dini.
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="space-y-4 rounded border border-[#d8d5cc] bg-white p-5 lg:col-span-5">
          <h2 className="text-base font-bold text-[#16191d]">Input Pengisian BBM / Pelumas</h2>
          <div>
            <label htmlFor="fl-unit" className="mb-1 block text-xs font-semibold">Unit Alat Berat *</label>
            <select id="fl-unit" required value={form.unitId} onChange={(e) => handleUnitChange(e.target.value)} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
              <option value="">Pilih unit...</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>{u.code} ({u.model})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="fl-type" className="mb-1 block text-xs font-semibold">Jenis Fluida *</label>
              <select id="fl-type" value={form.fluidType} onChange={(e) => setForm({ ...form, fluidType: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                <option value="SOLAR">Solar (BBM)</option>
                <option value="OLI_ENGINE">Oli Engine</option>
                <option value="OLI_HIDROLIK">Oli Hidrolik</option>
                <option value="OLI_TRANSMISI">Oli Transmisi</option>
                <option value="GREASE">Grease</option>
              </select>
            </div>
            <div>
              <label htmlFor="fl-ltr" className="mb-1 block text-xs font-semibold">Jumlah (Liter / Kg) *</label>
              <input id="fl-ltr" type="number" step="0.1" min="0.1" required value={form.liters} onChange={(e) => setForm({ ...form, liters: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="fl-hm" className="mb-1 block text-xs font-semibold">HM Saat Pengisian *</label>
              <input id="fl-hm" type="number" step="0.1" min="0" required value={form.hmReading} onChange={(e) => setForm({ ...form, hmReading: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="fl-by" className="mb-1 block text-xs font-semibold">Petugas Fuel Truck *</label>
              <input id="fl-by" required placeholder="Nama petugas" value={form.filledBy} onChange={(e) => setForm({ ...form, filledBy: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
            </div>
          </div>
          <button type="submit" disabled={submitting} className="min-h-11 w-full rounded bg-[#d97706] text-sm font-semibold text-white hover:bg-[#b45309] disabled:opacity-60">
            {submitting ? "Menyimpan..." : "Simpan Log Pengisian"}
          </button>
        </form>

        <section className="rounded border border-[#d8d5cc] bg-white lg:col-span-7">
          <div className="border-b border-[#ebe9e2] px-4 py-3">
            <h2 className="text-sm font-bold text-[#16191d]">Ringkasan Konsumsi Solar & Fuel Ratio per Unit</h2>
          </div>
          {loading ? (
            <div className="p-5 text-sm text-[#4f5663]">Memuat ringkasan konsumsi BBM...</div>
          ) : error ? (
            <div className="p-5 text-sm text-[#7f1d1d]">{error}</div>
          ) : ratioSummary.length === 0 ? (
            <div className="p-6 text-sm text-[#4f5663]">
              Belum ada data pengisian Solar. Fuel Ratio (Liter/HM) otomatis terhitung setelah minimal 2 kali pengisian Solar per unit.
            </div>
          ) : (
            <div className="divide-y divide-[#ebe9e2]">
              {ratioSummary.map((r) => (
                <div key={r.unitCode} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div>
                    <div className="font-mono font-bold text-[#16191d]">{r.unitCode}</div>
                    <div className="text-xs text-[#4f5663]">{r.unitName} ({r.fills}x isi)</div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="font-bold text-[#16191d]">{r.totalLiters.toLocaleString("id-ID")} L</div>
                    <div className="text-xs text-[#b45309]">
                      {r.avgRatio !== null ? `${r.avgRatio} L/HM` : "Menunggu HM berikutnya"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Tabel Riwayat */}
      <section className="overflow-x-auto rounded border border-[#d8d5cc] bg-white">
        <div className="border-b border-[#ebe9e2] px-4 py-3">
          <h2 className="text-sm font-bold text-[#16191d]">Riwayat Pengisian BBM & Pelumas</h2>
        </div>
        {logs.length === 0 ? (
          <div className="p-6 text-sm text-[#4f5663]">Belum ada transaksi pengisian tercatat.</div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-[#d8d5cc] bg-[#f9f8f5] text-xs uppercase text-[#4f5663]">
              <tr>
                <th className="px-4 py-3 font-semibold">Dokumen</th>
                <th className="px-4 py-3 font-semibold">Unit</th>
                <th className="px-4 py-3 font-semibold">Fluida</th>
                <th className="px-4 py-3 text-right font-semibold">Jumlah</th>
                <th className="px-4 py-3 text-right font-semibold">HM</th>
                <th className="px-4 py-3 text-right font-semibold">Fuel Ratio</th>
                <th className="px-4 py-3 font-semibold">Petugas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebe9e2]">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 font-mono font-semibold text-[#16191d]">{l.docNumber}</td>
                  <td className="px-4 py-2.5 font-mono">{l.unit.code}</td>
                  <td className="px-4 py-2.5">{l.fluidType.replaceAll("_", " ")}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">{l.liters} L</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{l.hmReading}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#b45309]">
                    {l.fuelRatio !== null ? `${l.fuelRatio} L/HM` : "-"}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-[#4f5663]">{l.filledBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
