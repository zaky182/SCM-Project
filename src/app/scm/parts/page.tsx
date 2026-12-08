"use client";

import React, { useCallback, useEffect, useState } from "react";
import { QrLabelModal } from "@/components/QrLabelModal";
import { ImportExcelModal } from "@/components/ImportExcelModal";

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
  binLocationId: string | null;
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
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [showAddPart, setShowAddPart] = useState(false);
  const [showAddBin, setShowAddBin] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [qrTarget, setQrTarget] = useState<PartRow | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<PartRow | null>(null);
  const [editTarget, setEditTarget] = useState<PartRow | null>(null);

  const [partForm, setPartForm] = useState({
    partNumber: "",
    name: "",
    category: "FAST_MOVING",
    uom: "PCS",
    compatibleModels: "",
    minStock: "2",
    maxStock: "10",
    reorderPoint: "4",
    initialStock: "0",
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

  const [adjustForm, setAdjustForm] = useState({
    mode: "SET_PHYSICAL" as "SET_PHYSICAL" | "ADD" | "SUBTRACT",
    quantity: "0",
    actorName: "",
    reason: "",
  });

  const [editForm, setEditForm] = useState({
    name: "",
    category: "FAST_MOVING",
    uom: "PCS",
    compatibleModels: "",
    minStock: "0",
    maxStock: "0",
    reorderPoint: "0",
    binLocationId: "",
    requiresCoreReturn: false,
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

  useEffect(() => {
    if (!adjustTarget && !editTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAdjustTarget(null);
        setEditTarget(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [adjustTarget, editTarget]);

  async function handleCreateBin(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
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
      setFeedback({ type: "ok", text: `Lokasi Bin ${json.data.code} berhasil ditambahkan.` });
      await loadData();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal menyimpan bin." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreatePart(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/parts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...partForm,
          minStock: Number(partForm.minStock),
          maxStock: Number(partForm.maxStock),
          reorderPoint: Number(partForm.reorderPoint),
          initialStock: Number(partForm.initialStock || 0),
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
        initialStock: "0",
        requiresCoreReturn: false,
        binLocationId: "",
        interchangePartNumber: "",
        interchangeBrand: "",
      });
      setFeedback({ type: "ok", text: `Spare part ${json.data.partNumber} berhasil disimpan.` });
      await loadData();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal menyimpan part." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdjustSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/parts/${adjustTarget.id}/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: adjustForm.mode,
          quantity: Number(adjustForm.quantity),
          actorName: adjustForm.actorName,
          reason: adjustForm.reason,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyesuaikan stok.");
      setAdjustTarget(null);
      setFeedback({
        type: "ok",
        text: `Stok ${adjustTarget.partNumber} diperbarui menjadi ${json.data.stock.qtyOnHand} ${adjustTarget.uom} (Ref: ${json.data.ledger.refNumber}).`,
      });
      await loadData();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal menyesuaikan stok." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/parts/${editTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editForm,
          minStock: Number(editForm.minStock),
          maxStock: Number(editForm.maxStock),
          reorderPoint: Number(editForm.reorderPoint),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memperbarui master part.");
      setEditTarget(null);
      setFeedback({ type: "ok", text: `Data master ${editTarget.partNumber} berhasil diperbarui.` });
      await loadData();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal memperbarui part." });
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
            Kelola master part, sesuaikan stok (opname/adjustment tercatat di Kartu Stok), dan cetak label QR.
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
              setFeedback(null);
              setShowAddBin((v) => !v);
            }}
            className="min-h-11 rounded border border-[#1c2229] bg-white px-4 text-sm font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
          >
            {showAddBin ? "Tutup Form Bin" : "+ Tambah Bin/Rak"}
          </button>
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setShowAddPart((v) => !v);
            }}
            className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309]"
          >
            {showAddPart ? "Tutup Form Part" : "+ Tambah Spare Part"}
          </button>
        </div>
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
              <label htmlFor="p-init" className="mb-1 block text-xs font-semibold">Stok Awal (Opsional)</label>
              <input id="p-init" type="number" min="0" value={partForm.initialStock} onChange={(e) => setPartForm({ ...partForm, initialStock: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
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
            <div className="flex items-end">
              <label className="flex min-h-11 items-center gap-2 text-xs font-medium text-[#16191d]">
                <input type="checkbox" checked={partForm.requiresCoreReturn} onChange={(e) => setPartForm({ ...partForm, requiresCoreReturn: e.target.checked })} className="h-4 w-4" />
                Wajib Core Return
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
                <th className="px-4 py-3 text-right font-semibold">Tindakan</th>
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
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setFeedback(null);
                            setAdjustTarget(p);
                            setAdjustForm({
                              mode: "SET_PHYSICAL",
                              quantity: String(p.qtyOnHand),
                              actorName: "",
                              reason: "",
                            });
                          }}
                          className="min-h-10 rounded bg-[#1c2229] px-3 text-xs font-semibold text-white hover:bg-[#27303a]"
                        >
                          Adjust Stok
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFeedback(null);
                            setEditTarget(p);
                            setEditForm({
                              name: p.name,
                              category: p.category,
                              uom: p.uom,
                              compatibleModels: p.compatibleModels ?? "",
                              minStock: String(p.minStock),
                              maxStock: String(p.maxStock),
                              reorderPoint: String(p.reorderPoint),
                              binLocationId: p.binLocationId ?? "",
                              requiresCoreReturn: p.requiresCoreReturn,
                            });
                          }}
                          className="min-h-10 rounded border border-[#1c2229] px-3 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setQrTarget(p)}
                          className="min-h-10 rounded border border-[#d8d5cc] px-3 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
                        >
                          QR
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Adjust Stok (Audit Trail ke StockLedger) */}
      {adjustTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="adjust-modal-title"
        >
          <form onSubmit={handleAdjustSubmit} className="w-full max-w-md rounded border border-[#d8d5cc] bg-white p-5">
            <h2 id="adjust-modal-title" className="text-base font-bold text-[#16191d]">
              Adjust Stok: <span className="font-mono">{adjustTarget.partNumber}</span>
            </h2>
            <p className="mt-1 text-xs text-[#4f5663]">
              {adjustTarget.name} | Saat ini On-Hand:{" "}
              <strong className="font-mono">{adjustTarget.qtyOnHand} {adjustTarget.uom}</strong>{" "}
              (Reserved: <strong className="font-mono">{adjustTarget.qtyReserved}</strong>)
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="adj-mode" className="mb-1 block text-xs font-semibold text-[#16191d]">
                  Metode Penyesuaian *
                </label>
                <select
                  id="adj-mode"
                  value={adjustForm.mode}
                  onChange={(e) =>
                    setAdjustForm({
                      ...adjustForm,
                      mode: e.target.value as "SET_PHYSICAL" | "ADD" | "SUBTRACT",
                    })
                  }
                  className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm"
                >
                  <option value="SET_PHYSICAL">Set Jumlah Fisik Baru (Opname)</option>
                  <option value="ADD">Tambah Stok (+)</option>
                  <option value="SUBTRACT">Kurangi Stok (-)</option>
                </select>
              </div>
              <div>
                <label htmlFor="adj-qty" className="mb-1 block text-xs font-semibold text-[#16191d]">
                  {adjustForm.mode === "SET_PHYSICAL"
                    ? `Jumlah Fisik Baru (${adjustTarget.uom}) *`
                    : `Jumlah Perubahan (${adjustTarget.uom}) *`}
                </label>
                <input
                  id="adj-qty"
                  type="number"
                  min={adjustForm.mode === "SET_PHYSICAL" ? "0" : "1"}
                  required
                  value={adjustForm.quantity}
                  onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })}
                  className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="adj-actor" className="mb-1 block text-xs font-semibold text-[#16191d]">
                  Nama Petugas Gudang *
                </label>
                <input
                  id="adj-actor"
                  required
                  placeholder="Nama warehouse keeper / SCM"
                  value={adjustForm.actorName}
                  onChange={(e) => setAdjustForm({ ...adjustForm, actorName: e.target.value })}
                  className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="adj-reason" className="mb-1 block text-xs font-semibold text-[#16191d]">
                  Alasan Penyesuaian (Tercatat di Kartu Stok) *
                </label>
                <input
                  id="adj-reason"
                  required
                  placeholder="Input stok awal / hasil stock opname / koreksi selisih"
                  value={adjustForm.reason}
                  onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                  className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm font-medium text-[#16191d]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309] disabled:opacity-60"
              >
                {submitting ? "Menyimpan..." : "Simpan Penyesuaian"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Edit Master Part */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-part-modal-title"
        >
          <form onSubmit={handleEditSubmit} className="w-full max-w-lg rounded border border-[#d8d5cc] bg-white p-5">
            <h2 id="edit-part-modal-title" className="text-base font-bold text-[#16191d]">
              Edit Master Part: <span className="font-mono">{editTarget.partNumber}</span>
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="ep-name" className="mb-1 block text-xs font-semibold">Nama Spare Part *</label>
                <input id="ep-name" required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
              </div>
              <div>
                <label htmlFor="ep-cat" className="mb-1 block text-xs font-semibold">Kategori *</label>
                <select id="ep-cat" value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                  <option value="FAST_MOVING">Fast Moving</option>
                  <option value="SLOW_MOVING">Slow Moving</option>
                  <option value="CONSUMABLE">Consumable</option>
                  <option value="MAJOR_COMPONENT">Major Component</option>
                  <option value="TYRE">Tyre (Ban)</option>
                  <option value="LUBRICANT">Lubricant / Oli</option>
                </select>
              </div>
              <div>
                <label htmlFor="ep-bin" className="mb-1 block text-xs font-semibold">Lokasi Bin / Rak</label>
                <select id="ep-bin" value={editForm.binLocationId} onChange={(e) => setEditForm({ ...editForm, binLocationId: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                  <option value="">Belum ditetapkan</option>
                  {bins.map((b) => (
                    <option key={b.id} value={b.id}>{b.code}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ep-uom" className="mb-1 block text-xs font-semibold">Satuan (UoM) *</label>
                <input id="ep-uom" required value={editForm.uom} onChange={(e) => setEditForm({ ...editForm, uom: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
              </div>
              <div>
                <label htmlFor="ep-rop" className="mb-1 block text-xs font-semibold">Reorder Point (ROP)</label>
                <input id="ep-rop" type="number" min="0" value={editForm.reorderPoint} onChange={(e) => setEditForm({ ...editForm, reorderPoint: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
              </div>
              <div>
                <label htmlFor="ep-min" className="mb-1 block text-xs font-semibold">Min Stok</label>
                <input id="ep-min" type="number" min="0" value={editForm.minStock} onChange={(e) => setEditForm({ ...editForm, minStock: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
              </div>
              <div>
                <label htmlFor="ep-max" className="mb-1 block text-xs font-semibold">Max Stok</label>
                <input id="ep-max" type="number" min="0" value={editForm.maxStock} onChange={(e) => setEditForm({ ...editForm, maxStock: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="flex items-center gap-2 text-xs font-medium text-[#16191d]">
                  <input type="checkbox" checked={editForm.requiresCoreReturn} onChange={(e) => setEditForm({ ...editForm, requiresCoreReturn: e.target.checked })} className="h-4 w-4" />
                  Wajib serah terima part bekas / Core Return
                </label>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setEditTarget(null)} className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm">Batal</button>
              <button type="submit" disabled={submitting} className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309] disabled:opacity-60">
                {submitting ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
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

      {showImport && (
        <ImportExcelModal
          title="Import / Update Katalog Part, Bin & Stok dari Excel"
          description="Lokasi Bin yang belum ada akan dibuat otomatis. Part baru akan ditambahkan; part lama akan diperbarui beserta penyesuaian stoknya ke Kartu Stok."
          templateUrl="/api/import/template?type=parts"
          importUrl="/api/import/parts"
          onSuccess={loadData}
          onClose={() => setShowImport(false)}
        />
      )}
    </div>
  );
}
