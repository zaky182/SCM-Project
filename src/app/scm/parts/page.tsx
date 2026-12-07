"use client";

import React, { useCallback, useEffect, useState } from "react";
import { QrLabelModal } from "@/components/QrLabelModal";

interface BinRow {
  id: string;
  code: string;
  zone: string;
  rack: string;
  shelf: string;
}

interface PartRow {
  id: string;
  partNumber: string;
  name: string;
  category: string;
  uom: string;
  compatibleModels: string | null;
  minStock: number;
  maxStock: number;
  reorderPoint: number;
  requiresCoreReturn: boolean;
  qtyOnHand: number;
  qtyReserved: number;
  qtyAvailable: number;
  binLocation: { code: string } | null;
  interchanges: Array<{ id: string; altPartNumber: string; brand: string | null }>;
}

export default function PartsPage() {
  const [parts, setParts] = useState<PartRow[]>([]);
  const [bins, setBins] = useState<BinRow[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formMsg, setFormMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [showAddPart, setShowAddPart] = useState(false);
  const [showAddBin, setShowAddBin] = useState(false);
  const [qrTarget, setQrTarget] = useState<PartRow | null>(null);

  const [partForm, setPartForm] = useState({
    partNumber: "",
    name: "",
    category: "FAST_MOVING",
    uom: "PCS",
    compatibleModels: "",
    minStock: "2",
    maxStock: "10",
    reorderPoint: "4",
    requiresCoreReturn: false,
    binLocationId: "",
    interchangePartNumber: "",
    interchangeBrand: "",
  });

  const [binForm, setBinForm] = useState({
    code: "",
    zone: "A",
    rack: "01",
    shelf: "01",
    description: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pRes, bRes] = await Promise.all([
        fetch(`/api/parts${query ? `?q=${encodeURIComponent(query)}` : ""}`, { cache: "no-store" }),
        fetch("/api/bins", { cache: "no-store" }),
      ]);
      const [pJson, bJson] = await Promise.all([pRes.json(), bRes.json()]);
      if (!pRes.ok) throw new Error(pJson.error || "Gagal memuat Katalog Part.");
      setParts(pJson.data);
      if (bRes.ok) setBins(bJson.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateBin(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormMsg(null);
    try {
      const res = await fetch("/api/bins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(binForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan Bin.");
      setShowAddBin(false);
      setBinForm({ code: "", zone: "A", rack: "01", shelf: "01", description: "" });
      await loadData();
    } catch (err) {
      setFormMsg(err instanceof Error ? err.message : "Gagal menyimpan bin.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreatePart(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormMsg(null);
    try {
      const res = await fetch("/api/parts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...partForm,
          minStock: Number(partForm.minStock),
          maxStock: Number(partForm.maxStock),
          reorderPoint: Number(partForm.reorderPoint),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan spare part.");
      setShowAddPart(false);
      setPartForm({
        partNumber: "",
        name: "",
        category: "FAST_MOVING",
        uom: "PCS",
        compatibleModels: "",
        minStock: "2",
        maxStock: "10",
        reorderPoint: "4",
        requiresCoreReturn: false,
        binLocationId: "",
        interchangePartNumber: "",
        interchangeBrand: "",
      });
      await loadData();
    } catch (err) {
      setFormMsg(err instanceof Error ? err.message : "Gagal menyimpan part.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#d8d5cc] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
            Katalog Spare Part, Interchange & Lokasi Bin
          </h1>
          <p className="mt-1 text-sm text-[#4f5663]">
            Pantau stok On-Hand, Reserved, Available, batas ROP, dan cetak label QR gudang.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setFormMsg(null);
              setShowAddBin((v) => !v);
            }}
            className="min-h-11 rounded border border-[#1c2229] bg-white px-4 text-sm font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
          >
            {showAddBin ? "Tutup Form Bin" : "+ Tambah Bin/Rak"}
          </button>
          <button
            type="button"
            onClick={() => {
              setFormMsg(null);
              setShowAddPart((v) => !v);
            }}
            className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309]"
          >
            {showAddPart ? "Tutup Form Part" : "+ Tambah Spare Part"}
          </button>
        </div>
      </div>

      {formMsg && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-3 text-sm text-[#7f1d1d]">
          {formMsg}
        </div>
      )}

      {showAddBin && (
        <form onSubmit={handleCreateBin} className="rounded border border-[#d8d5cc] bg-white p-5">
          <h2 className="mb-3 text-base font-bold text-[#16191d]">Tambah Lokasi Bin / Rak Gudang</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label htmlFor="b-code" className="mb-1 block text-xs font-semibold">Kode Bin *</label>
              <input id="b-code" required placeholder="A-01-01" value={binForm.code} onChange={(e) => setBinForm({ ...binForm, code: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="b-zone" className="mb-1 block text-xs font-semibold">Zona *</label>
              <input id="b-zone" required value={binForm.zone} onChange={(e) => setBinForm({ ...binForm, zone: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="b-rack" className="mb-1 block text-xs font-semibold">Rak *</label>
              <input id="b-rack" required value={binForm.rack} onChange={(e) => setBinForm({ ...binForm, rack: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="b-shelf" className="mb-1 block text-xs font-semibold">Shelf *</label>
              <input id="b-shelf" required value={binForm.shelf} onChange={(e) => setBinForm({ ...binForm, shelf: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="b-desc" className="mb-1 block text-xs font-semibold">Keterangan</label>
              <input id="b-desc" placeholder="Area Filter" value={binForm.description} onChange={(e) => setBinForm({ ...binForm, description: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAddBin(false)} className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm">Batal</button>
            <button type="submit" disabled={submitting} className="min-h-11 rounded bg-[#1c2229] px-4 text-sm font-semibold text-white">Simpan Bin</button>
          </div>
        </form>
      )}

      {showAddPart && (
        <form onSubmit={handleCreatePart} className="rounded border border-[#d8d5cc] bg-white p-5">
          <h2 className="mb-4 text-base font-bold text-[#16191d]">Registrasi Master Spare Part</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="p-pn" className="mb-1 block text-xs font-semibold">Part Number (OEM) *</label>
              <input id="p-pn" required placeholder="600-211-1340" value={partForm.partNumber} onChange={(e) => setPartForm({ ...partForm, partNumber: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="p-name" className="mb-1 block text-xs font-semibold">Nama Spare Part *</label>
              <input id="p-name" required placeholder="Oil Filter Engine PC200-8" value={partForm.name} onChange={(e) => setPartForm({ ...partForm, name: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
            </div>
            <div>
              <label htmlFor="p-cat" className="mb-1 block text-xs font-semibold">Kategori *</label>
              <select id="p-cat" value={partForm.category} onChange={(e) => setPartForm({ ...partForm, category: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                <option value="FAST_MOVING">Fast Moving</option>
                <option value="SLOW_MOVING">Slow Moving</option>
                <option value="CONSUMABLE">Consumable</option>
                <option value="MAJOR_COMPONENT">Major Component</option>
                <option value="TYRE">Tyre (Ban)</option>
                <option value="LUBRICANT">Lubricant / Oli</option>
              </select>
            </div>
            <div>
              <label htmlFor="p-uom" className="mb-1 block text-xs font-semibold">Satuan (UoM) *</label>
              <input id="p-uom" required placeholder="PCS / SET / LTR" value={partForm.uom} onChange={(e) => setPartForm({ ...partForm, uom: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="p-bin" className="mb-1 block text-xs font-semibold">Lokasi Bin / Rak</label>
              <select id="p-bin" value={partForm.binLocationId} onChange={(e) => setPartForm({ ...partForm, binLocationId: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                <option value="">Belum ditetapkan</option>
                {bins.map((b) => (
                  <option key={b.id} value={b.id}>{b.code}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="p-rop" className="mb-1 block text-xs font-semibold">Reorder Point (ROP)</label>
              <input id="p-rop" type="number" min="0" value={partForm.reorderPoint} onChange={(e) => setPartForm({ ...partForm, reorderPoint: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="p-min" className="mb-1 block text-xs font-semibold">Min / Max Stok</label>
              <div className="flex gap-2">
                <input id="p-min" type="number" min="0" aria-label="Stok minimum" value={partForm.minStock} onChange={(e) => setPartForm({ ...partForm, minStock: e.target.value })} className="min-h-11 w-1/2 rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
                <input type="number" min="0" aria-label="Stok maksimum" value={partForm.maxStock} onChange={(e) => setPartForm({ ...partForm, maxStock: e.target.value })} className="min-h-11 w-1/2 rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
              </div>
            </div>
            <div>
              <label htmlFor="p-alt" className="mb-1 block text-xs font-semibold">Part Interchange (Opsional)</label>
              <input id="p-alt" placeholder="Misal: LF9009" value={partForm.interchangePartNumber} onChange={(e) => setPartForm({ ...partForm, interchangePartNumber: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="p-brand" className="mb-1 block text-xs font-semibold">Merek Interchange</label>
              <input id="p-brand" placeholder="Fleetguard / Donaldson" value={partForm.interchangeBrand} onChange={(e) => setPartForm({ ...partForm, interchangeBrand: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
            </div>
            <div className="sm:col-span-2 flex items-end">
              <label className="flex min-h-11 items-center gap-2 text-xs font-medium text-[#16191d]">
                <input type="checkbox" checked={partForm.requiresCoreReturn} onChange={(e) => setPartForm({ ...partForm, requiresCoreReturn: e.target.checked })} className="h-4 w-4" />
                Wajib serah terima part bekas / Core Return saat penggantian
              </label>
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAddPart(false)} className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm">Batal</button>
            <button type="submit" disabled={submitting} className="min-h-11 rounded bg-[#d97706] px-5 text-sm font-semibold text-white hover:bg-[#b45309]">
              {submitting ? "Menyimpan..." : "Simpan Spare Part"}
            </button>
          </div>
        </form>
      )}

      {/* Pencarian Part / Interchange */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="search-part" className="sr-only">Cari Part Number, Nama, atau Interchange</label>
        <input
          id="search-part"
          type="search"
          placeholder="Cari Part Number, nama part, atau nomor Interchange..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-h-11 flex-1 rounded border border-[#d8d5cc] bg-white px-3 text-sm"
        />
      </div>

      {loading && (
        <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
          Memuat katalog spare part dan saldo gudang...
        </div>
      )}

      {!loading && error && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-5 text-[#7f1d1d]">
          <p className="text-sm font-semibold">{error}</p>
          <button type="button" onClick={loadData} className="mt-3 min-h-11 rounded bg-[#7f1d1d] px-4 text-sm font-semibold text-white">Coba Lagi</button>
        </div>
      )}

      {!loading && !error && parts.length === 0 && (
        <div className="rounded border border-[#d8d5cc] bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#16191d]">Belum ada spare part ditemukan</p>
          <p className="mt-1 text-sm text-[#4f5663]">
            Tambahkan Master Spare Part terlebih dahulu agar bisa menerima barang (GR) dan memenuhi MR dari Plant.
          </p>
        </div>
      )}

      {!loading && !error && parts.length > 0 && (
        <div className="overflow-x-auto rounded border border-[#d8d5cc] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#d8d5cc] bg-[#f9f8f5] text-xs uppercase text-[#4f5663]">
              <tr>
                <th className="px-4 py-3 font-semibold">Part Number & Nama</th>
                <th className="px-4 py-3 font-semibold">Interchange</th>
                <th className="px-4 py-3 font-semibold">Bin</th>
                <th className="px-4 py-3 text-right font-semibold">On-Hand</th>
                <th className="px-4 py-3 text-right font-semibold">Reserved</th>
                <th className="px-4 py-3 text-right font-semibold">Available</th>
                <th className="px-4 py-3 text-right font-semibold">ROP</th>
                <th className="px-4 py-3 text-right font-semibold">Label QR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebe9e2]">
              {parts.map((p) => {
                const isLow = p.qtyAvailable <= p.reorderPoint;
                return (
                  <tr key={p.id} className="hover:bg-[#faf9f6]">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-[#16191d]">{p.partNumber}</div>
                      <div className="text-xs text-[#4f5663]">{p.name}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#4f5663]">
                      {p.interchanges.length > 0
                        ? p.interchanges.map((ic) => `${ic.altPartNumber}${ic.brand ? ` (${ic.brand})` : ""}`).join(", ")
                        : "-"}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#16191d]">
                      {p.binLocation?.code ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {p.qtyOnHand} {p.uom}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#b45309]">
                      {p.qtyReserved}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono font-bold tabular-nums ${isLow ? "text-[#b91c1c]" : "text-[#15803d]"}`}>
                      {p.qtyAvailable} {p.uom}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#4f5663]">
                      {p.reorderPoint}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setQrTarget(p)}
                        className="min-h-10 rounded border border-[#d8d5cc] px-3 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
                      >
                        Cetak QR
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {qrTarget && (
        <QrLabelModal
          partNumber={qrTarget.partNumber}
          partName={qrTarget.name}
          binCode={qrTarget.binLocation?.code ?? "-"}
          onClose={() => setQrTarget(null)}
        />
      )}
    </div>
  );
}
