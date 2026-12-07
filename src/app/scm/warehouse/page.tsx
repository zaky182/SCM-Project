"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { QrCameraModal } from "@/components/QrCameraModal";

interface PartOption {
  id: string;
  partNumber: string;
  name: string;
  uom: string;
  qtyOnHand: number;
  qtyAvailable: number;
  interchanges?: Array<{ altPartNumber: string; brand: string | null }>;
}

interface WoOption {
  id: string;
  woNumber: string;
  title: string;
  status: string;
  unit: { code: string } | null;
}

interface MrRow {
  id: string;
  mrNumber: string;
  status: string;
  workOrder: { id: string; woNumber: string; unit: { code: string } | null };
  items: Array<{
    id: string;
    partId: string;
    qtyRequested: number;
    qtyIssued: number;
    part: { id: string; partNumber: string; name: string; uom: string };
  }>;
}

interface OpenPoRow {
  id: string;
  poNumber: string;
  status: string;
  etaDate: string | null;
  vendor: { name: string };
  items: Array<{
    id: string;
    partId: string;
    qtyOrdered: number;
    qtyReceived: number;
    part: { id: string; partNumber: string; name: string; uom: string };
  }>;
}

export default function WarehousePage() {
  const [activeTab, setActiveTab] = useState<"GI" | "GR" | "RETURN">("GI");
  const [parts, setParts] = useState<PartOption[]>([]);
  const [workOrders, setWorkOrders] = useState<WoOption[]>([]);
  const [mrs, setMrs] = useState<MrRow[]>([]);
  const [openPos, setOpenPos] = useState<OpenPoRow[]>([]);
  const [recentGis, setRecentGis] = useState<Array<{ id: string; giNumber: string; issuedAt: string; receivedBy: string; workOrder: { woNumber: string } }>>([]);
  const [recentGrs, setRecentGrs] = useState<Array<{ id: string; grNumber: string; receivedAt: string; supplierName: string }>>([]);
  const [recentRets, setRecentRets] = useState<Array<{ id: string; returnNumber: string; returnedAt: string; workOrder: { woNumber: string } }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string; printHref?: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [scanCode, setScanCode] = useState("");
  const [showCamera, setShowCamera] = useState(false);

  const [grForm, setGrForm] = useState({
    poId: "",
    poItemId: "",
    supplierName: "",
    referenceNo: "",
    receivedBy: "",
    partId: "",
    qtyReceived: "1",
    notes: "",
  });

  const [giForm, setGiForm] = useState({
    workOrderId: "",
    mrId: "",
    mrItemId: "",
    partId: "",
    qtyIssued: "1",
    issuedBy: "",
    receivedBy: "",
    notes: "",
  });

  const [retForm, setRetForm] = useState({
    workOrderId: "",
    partId: "",
    qtyReturned: "1",
    reason: "",
    returnedBy: "",
    receivedBy: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pRes, woRes, mrRes, poRes, giRes, grRes, rtRes] = await Promise.all([
        fetch("/api/parts", { cache: "no-store" }),
        fetch("/api/work-orders", { cache: "no-store" }),
        fetch("/api/material-requests", { cache: "no-store" }),
        fetch("/api/procurement/po", { cache: "no-store" }),
        fetch("/api/goods-issue", { cache: "no-store" }),
        fetch("/api/goods-receipt", { cache: "no-store" }),
        fetch("/api/material-returns", { cache: "no-store" }),
      ]);
      const [pJson, woJson, mrJson, poJson, giJson, grJson, rtJson] = await Promise.all([
        pRes.json(),
        woRes.json(),
        mrRes.json(),
        poRes.json(),
        giRes.json(),
        grRes.json(),
        rtRes.json(),
      ]);
      if (!pRes.ok) throw new Error(pJson.error || "Gagal memuat data gudang.");
      setParts(pJson.data);
      if (woRes.ok) {
        setWorkOrders(woJson.data.filter((w: WoOption) => w.status !== "CLOSED"));
      }
      if (mrRes.ok) {
        setMrs(mrJson.data.filter((m: MrRow) => m.status !== "ISSUED" && m.status !== "CANCELLED"));
      }
      if (poRes.ok) {
        setOpenPos(
          poJson.data.filter((po: OpenPoRow) => po.status === "ISSUED" || po.status === "PARTIALLY_RECEIVED")
        );
      }
      if (giRes.ok) setRecentGis(giJson.data.slice(0, 8));
      if (grRes.ok) setRecentGrs(grJson.data.slice(0, 8));
      if (rtRes.ok) setRecentRets(rtJson.data.slice(0, 8));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const scanSuggestions = React.useMemo(() => {
    const q = scanCode.trim().toLowerCase();
    if (q.length < 2) return [];
    return parts
      .filter(
        (p) =>
          p.partNumber.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          (p.interchanges ?? []).some((ic) => ic.altPartNumber.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [scanCode, parts]);

  function applyPartSelection(found: PartOption, clearInput = true) {
    if (activeTab === "GI") setGiForm((prev) => ({ ...prev, partId: found.id }));
    if (activeTab === "GR") setGrForm((prev) => ({ ...prev, partId: found.id }));
    if (activeTab === "RETURN") setRetForm((prev) => ({ ...prev, partId: found.id }));
    if (clearInput) setScanCode("");
    setFeedback({
      type: "ok",
      text: `Spare part dipilih: ${found.partNumber} (${found.name}) | On-Hand: ${found.qtyOnHand} ${found.uom}`,
    });
  }

  function resolveScannedCode(rawCode: string, notifyNotFound = false) {
    const trimmed = rawCode.trim();
    const upper = trimmed.toUpperCase();
    if (!upper) return;

    // 1. Cek kecocokan persis dengan Part Number atau Interchange
    const exactPart = parts.find(
      (p) =>
        p.partNumber.toUpperCase() === upper ||
        (p.interchanges ?? []).some((ic) => ic.altPartNumber.toUpperCase() === upper)
    );
    if (exactPart) {
      applyPartSelection(exactPart, true);
      return;
    }

    // 2. Cek kecocokan dengan Nomor Work Order (WO-...)
    const matchedWo = workOrders.find((w) => w.woNumber.toUpperCase() === upper);
    if (matchedWo) {
      setActiveTab("GI");
      setGiForm((prev) => ({ ...prev, workOrderId: matchedWo.id }));
      setScanCode("");
      setFeedback({
        type: "ok",
        text: `Work Order dipilih pada tab Goods Issue: ${matchedWo.woNumber} (${matchedWo.unit?.code ?? "WORKSHOP"})`,
      });
      return;
    }

    // 3. Cek kecocokan dengan Nomor PO terbuka (PO-...)
    const matchedPo = openPos.find((po) => po.poNumber.toUpperCase() === upper);
    if (matchedPo) {
      setActiveTab("GR");
      setGrForm((prev) => ({
        ...prev,
        poId: matchedPo.id,
        supplierName: matchedPo.vendor.name,
        referenceNo: matchedPo.poNumber,
      }));
      setScanCode("");
      setFeedback({
        type: "ok",
        text: `Purchase Order dipilih pada tab Goods Receipt: ${matchedPo.poNumber} (${matchedPo.vendor.name})`,
      });
      return;
    }

    // 4. Jika submit (Enter / tombol Cari) dan ada tepat 1 kandidat part, pilih otomatis
    if (notifyNotFound) {
      const partialMatches = parts.filter(
        (p) =>
          p.partNumber.toUpperCase().includes(upper) ||
          p.name.toUpperCase().includes(upper)
      );
      if (partialMatches.length === 1) {
        applyPartSelection(partialMatches[0], true);
        return;
      }
      setFeedback({
        type: "err",
        text: `Kode "${trimmed}" tidak ditemukan di Katalog Part, WO aktif, maupun PO terbuka.`,
      });
    }
  }

  function handleScanChange(code: string) {
    setScanCode(code);
    resolveScannedCode(code, false);
  }

  function handleScanSubmit(e: React.FormEvent) {
    e.preventDefault();
    resolveScannedCode(scanCode, true);
  }

  function prefillGiFromMr(mr: MrRow, item: MrRow["items"][0]) {
    const remaining = Math.max(1, item.qtyRequested - item.qtyIssued);
    setActiveTab("GI");
    setGiForm((prev) => ({
      ...prev,
      workOrderId: mr.workOrder.id,
      mrId: mr.id,
      mrItemId: item.id,
      partId: item.partId,
      qtyIssued: String(remaining),
    }));
    setFeedback({
      type: "ok",
      text: `Form Goods Issue diisi dari ${mr.mrNumber} (${item.part.partNumber}).`,
    });
  }

  function prefillGrFromPo(po: OpenPoRow, item: OpenPoRow["items"][0]) {
    const remaining = Math.max(1, item.qtyOrdered - item.qtyReceived);
    setActiveTab("GR");
    setGrForm((prev) => ({
      ...prev,
      poId: po.id,
      poItemId: item.id,
      supplierName: po.vendor.name,
      referenceNo: po.poNumber,
      partId: item.partId,
      qtyReceived: String(remaining),
    }));
    setFeedback({
      type: "ok",
      text: `Form Goods Receipt diisi dari ${po.poNumber} (${item.part.partNumber}).`,
    });
  }

  async function handleGrSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/goods-receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          poId: grForm.poId || null,
          supplierName: grForm.supplierName,
          referenceNo: grForm.referenceNo,
          receivedBy: grForm.receivedBy,
          notes: grForm.notes,
          items: [
            {
              partId: grForm.partId,
              poItemId: grForm.poItemId || null,
              qtyReceived: Number(grForm.qtyReceived),
            },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan Goods Receipt.");
      setFeedback({
        type: "ok",
        text: `Goods Receipt ${json.data.grNumber} berhasil dicatat dan stok bertambah.`,
        printHref: `/print/gr/${json.data.id}`,
      });
      setGrForm({ poId: "", poItemId: "", supplierName: "", referenceNo: "", receivedBy: "", partId: "", qtyReceived: "1", notes: "" });
      await loadData();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal menyimpan GR." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGiSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/goods-issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workOrderId: giForm.workOrderId,
          mrId: giForm.mrId || null,
          issuedBy: giForm.issuedBy,
          receivedBy: giForm.receivedBy,
          notes: giForm.notes,
          items: [
            {
              partId: giForm.partId,
              mrItemId: giForm.mrItemId || null,
              qtyIssued: Number(giForm.qtyIssued),
            },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mengeluarkan barang (GI).");
      setFeedback({
        type: "ok",
        text: `Goods Issue ${json.data.giNumber} selesai. Kartu stok dan status WO diperbarui.`,
        printHref: `/print/gi/${json.data.id}`,
      });
      setGiForm({ workOrderId: "", mrId: "", mrItemId: "", partId: "", qtyIssued: "1", issuedBy: "", receivedBy: "", notes: "" });
      await loadData();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal menyimpan GI." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReturnSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/material-returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...retForm,
          qtyReturned: Number(retForm.qtyReturned),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mencatat retur part.");
      setFeedback({
        type: "ok",
        text: `Retur ${json.data.returnNumber} dicatat. Stok dikembalikan ke gudang.`,
        printHref: `/print/return/${json.data.id}`,
      });
      setRetForm({ workOrderId: "", partId: "", qtyReturned: "1", reason: "", returnedBy: "", receivedBy: "" });
      await loadData();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal menyimpan retur." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[#d8d5cc] pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
          Operasional Gudang (GR / GI / Retur)
        </h1>
        <p className="mt-1 text-sm text-[#4f5663]">
          Terima barang dari PO terbuka, keluarkan part ke WO berdasarkan MR, dan kelola retur gudang.
        </p>
      </div>

      {/* Input Scanner USB / Kamera HP / Pencarian Cepat */}
      <form onSubmit={handleScanSubmit} className="relative rounded border border-[#d8d5cc] bg-white p-4">
        <label htmlFor="qr-scanner" className="mb-1.5 block text-xs font-semibold text-[#16191d]">
          Scan Barcode / QR (Part Number, Interchange, No. WO, atau No. PO)
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="qr-scanner"
            autoComplete="off"
            placeholder="Scan dengan USB scanner, ketik kode/nama part lalu Enter, atau klik Scan Kamera..."
            value={scanCode}
            onChange={(e) => handleScanChange(e.target.value)}
            className="min-h-11 flex-1 rounded border border-[#d8d5cc] px-3 font-mono text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="min-h-11 rounded border border-[#1c2229] bg-white px-4 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
            >
              Cari / Pilih
            </button>
            <button
              type="button"
              onClick={() => setShowCamera(true)}
              className="min-h-11 rounded bg-[#1c2229] px-4 text-xs font-semibold text-white hover:bg-[#27303a]"
            >
              Scan Kamera
            </button>
          </div>
        </div>

        {/* Dropdown Saran Instan saat mengetik */}
        {scanSuggestions.length > 0 && (
          <ul
            aria-label="Hasil pencarian spare part"
            className="mt-2 divide-y divide-[#ebe9e2] rounded border border-[#d8d5cc] bg-[#faf9f6]"
          >
            {scanSuggestions.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => applyPartSelection(p, true)}
                  className="flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-[#ebe9e2]"
                >
                  <div>
                    <span className="font-mono font-bold text-[#16191d]">{p.partNumber}</span>{" "}
                    <span className="text-[#4f5663]">{p.name}</span>
                  </div>
                  <span className="shrink-0 font-mono text-[#15803d]">
                    Stok: {p.qtyOnHand} {p.uom}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>

      {showCamera && (
        <QrCameraModal
          onDetected={(decoded) => resolveScannedCode(decoded, true)}
          onClose={() => setShowCamera(false)}
        />
      )}

      {feedback && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded border p-3 text-sm font-medium ${
            feedback.type === "ok"
              ? "border-[#86efac] bg-[#dcfce7] text-[#14532d]"
              : "border-[#fca5a5] bg-[#fee2e2] text-[#7f1d1d]"
          }`}
        >
          <span>{feedback.text}</span>
          {feedback.printHref && (
            <Link
              href={feedback.printHref}
              className="inline-flex min-h-9 items-center rounded bg-[#14532d] px-3 text-xs font-semibold text-white hover:bg-[#166534]"
            >
              Cetak Dokumen Ini
            </Link>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Jenis transaksi gudang">
        {[
          { key: "GI" as const, label: "Goods Issue (Keluar ke WO)" },
          { key: "GR" as const, label: `Goods Receipt (${openPos.length} PO Menunggu)` },
          { key: "RETURN" as const, label: "Material Return (Retur dari WO)" },
        ].map((t) => (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={activeTab === t.key}
            onClick={() => setActiveTab(t.key)}
            className={`min-h-11 rounded border px-4 text-sm font-semibold ${
              activeTab === t.key
                ? "border-[#1c2229] bg-[#1c2229] text-white"
                : "border-[#d8d5cc] bg-white text-[#4f5663] hover:bg-[#ebe9e2]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
          Memuat data stok gudang, antrean MR, dan PO terbuka...
        </div>
      )}

      {!loading && error && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-5 text-[#7f1d1d]">
          <p className="text-sm font-semibold">{error}</p>
          <button type="button" onClick={loadData} className="mt-3 min-h-11 rounded bg-[#7f1d1d] px-4 text-sm font-semibold text-white">Coba Lagi</button>
        </div>
      )}

      {!loading && !error && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Form Transaksi */}
          <div className="rounded border border-[#d8d5cc] bg-white p-5 lg:col-span-7">
            {activeTab === "GI" && (
              <form onSubmit={handleGiSubmit} className="space-y-4">
                <h2 className="text-base font-bold text-[#16191d]">
                  Goods Issue (Pengeluaran Part ke Work Order)
                </h2>
                <div>
                  <label htmlFor="gi-wo" className="mb-1 block text-xs font-semibold">Work Order Tujuan *</label>
                  <select id="gi-wo" required value={giForm.workOrderId} onChange={(e) => setGiForm({ ...giForm, workOrderId: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                    <option value="">Pilih WO aktif...</option>
                    {workOrders.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.woNumber} ({w.unit?.code ?? "WORKSHOP"}) | {w.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="gi-part" className="mb-1 block text-xs font-semibold">Spare Part *</label>
                  <select id="gi-part" required value={giForm.partId} onChange={(e) => setGiForm({ ...giForm, partId: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                    <option value="">Pilih spare part...</option>
                    {parts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.partNumber} | {p.name} (On-Hand: {p.qtyOnHand} {p.uom})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="gi-qty" className="mb-1 block text-xs font-semibold">Jumlah Keluar *</label>
                    <input id="gi-qty" type="number" min="1" required value={giForm.qtyIssued} onChange={(e) => setGiForm({ ...giForm, qtyIssued: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
                  </div>
                  <div>
                    <label htmlFor="gi-by" className="mb-1 block text-xs font-semibold">Petugas Gudang *</label>
                    <input id="gi-by" required placeholder="Nama staf SCM" value={giForm.issuedBy} onChange={(e) => setGiForm({ ...giForm, issuedBy: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
                  </div>
                  <div>
                    <label htmlFor="gi-recv" className="mb-1 block text-xs font-semibold">Diterima Mekanik *</label>
                    <input id="gi-recv" required placeholder="Nama mekanik" value={giForm.receivedBy} onChange={(e) => setGiForm({ ...giForm, receivedBy: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
                  </div>
                </div>
                <button type="submit" disabled={submitting} className="min-h-11 w-full rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309] disabled:opacity-60">
                  {submitting ? "Memproses..." : "Proses Goods Issue"}
                </button>
              </form>
            )}

            {activeTab === "GR" && (
              <form onSubmit={handleGrSubmit} className="space-y-4">
                <h2 className="text-base font-bold text-[#16191d]">
                  Goods Receipt (Penerimaan Barang Masuk ke Gudang)
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="gr-sup" className="mb-1 block text-xs font-semibold">Nama Supplier / Vendor *</label>
                    <input id="gr-sup" required placeholder="PT United Tractors / Vendor lokal" value={grForm.supplierName} onChange={(e) => setGrForm({ ...grForm, supplierName: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
                  </div>
                  <div>
                    <label htmlFor="gr-ref" className="mb-1 block text-xs font-semibold">No. PO / Surat Jalan</label>
                    <input id="gr-ref" placeholder="PO-2026-011 / SJ-8821" value={grForm.referenceNo} onChange={(e) => setGrForm({ ...grForm, referenceNo: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
                  </div>
                </div>
                <div>
                  <label htmlFor="gr-part" className="mb-1 block text-xs font-semibold">Spare Part Diterima *</label>
                  <select id="gr-part" required value={grForm.partId} onChange={(e) => setGrForm({ ...grForm, partId: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                    <option value="">Pilih spare part...</option>
                    {parts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.partNumber} | {p.name} ({p.uom})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="gr-qty" className="mb-1 block text-xs font-semibold">Jumlah Diterima *</label>
                    <input id="gr-qty" type="number" min="1" required value={grForm.qtyReceived} onChange={(e) => setGrForm({ ...grForm, qtyReceived: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
                  </div>
                  <div>
                    <label htmlFor="gr-by" className="mb-1 block text-xs font-semibold">Diterima Oleh (Gudang) *</label>
                    <input id="gr-by" required placeholder="Nama warehouse keeper" value={grForm.receivedBy} onChange={(e) => setGrForm({ ...grForm, receivedBy: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
                  </div>
                </div>
                <button type="submit" disabled={submitting} className="min-h-11 w-full rounded bg-[#15803d] px-4 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-60">
                  {submitting ? "Menyimpan..." : "Simpan Goods Receipt & Tambah Stok"}
                </button>
              </form>
            )}

            {activeTab === "RETURN" && (
              <form onSubmit={handleReturnSubmit} className="space-y-4">
                <h2 className="text-base font-bold text-[#16191d]">
                  Material Return (Retur Part Batal Pasang ke Gudang)
                </h2>
                <div>
                  <label htmlFor="rt-wo" className="mb-1 block text-xs font-semibold">Work Order Asal *</label>
                  <select id="rt-wo" required value={retForm.workOrderId} onChange={(e) => setRetForm({ ...retForm, workOrderId: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                    <option value="">Pilih WO...</option>
                    {workOrders.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.woNumber} ({w.unit?.code ?? "WORKSHOP"})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="rt-part" className="mb-1 block text-xs font-semibold">Spare Part Dikembalikan *</label>
                  <select id="rt-part" required value={retForm.partId} onChange={(e) => setRetForm({ ...retForm, partId: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                    <option value="">Pilih spare part...</option>
                    {parts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.partNumber} | {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="rt-qty" className="mb-1 block text-xs font-semibold">Jumlah Retur *</label>
                    <input id="rt-qty" type="number" min="1" required value={retForm.qtyReturned} onChange={(e) => setRetForm({ ...retForm, qtyReturned: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
                  </div>
                  <div>
                    <label htmlFor="rt-by" className="mb-1 block text-xs font-semibold">Dikembalikan Oleh *</label>
                    <input id="rt-by" required placeholder="Nama mekanik" value={retForm.returnedBy} onChange={(e) => setRetForm({ ...retForm, returnedBy: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
                  </div>
                  <div>
                    <label htmlFor="rt-recv" className="mb-1 block text-xs font-semibold">Diterima Gudang *</label>
                    <input id="rt-recv" required placeholder="Nama staf SCM" value={retForm.receivedBy} onChange={(e) => setRetForm({ ...retForm, receivedBy: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
                  </div>
                </div>
                <div>
                  <label htmlFor="rt-reason" className="mb-1 block text-xs font-semibold">Alasan Retur *</label>
                  <input id="rt-reason" required placeholder="Salah diagnosa / kelebihan ambil / batal ganti" value={retForm.reason} onChange={(e) => setRetForm({ ...retForm, reason: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
                </div>
                <button type="submit" disabled={submitting} className="min-h-11 w-full rounded bg-[#1c2229] px-4 text-sm font-semibold text-white hover:bg-[#27303a] disabled:opacity-60">
                  {submitting ? "Memproses..." : "Simpan Material Return"}
                </button>
              </form>
            )}
          </div>

          {/* Panel Kanan: Antrean PO Terbuka (saat GR) atau Antrean MR Terbuka (saat GI/Retur) */}
          <aside className="rounded border border-[#d8d5cc] bg-white lg:col-span-5">
            {activeTab === "GR" ? (
              <>
                <div className="border-b border-[#ebe9e2] px-4 py-3">
                  <h2 className="text-sm font-bold text-[#16191d]">
                    Antrean PO Terbuka (Menunggu Barang)
                  </h2>
                  <p className="text-xs text-[#4f5663]">
                    Klik item untuk langsung mengisi form Goods Receipt dari PO
                  </p>
                </div>
                {openPos.length === 0 ? (
                  <div className="p-5 text-sm text-[#4f5663]">
                    Tidak ada PO terbuka saat ini. Anda tetap bisa mencatat GR manual di form sebelah kiri.
                  </div>
                ) : (
                  <div className="divide-y divide-[#ebe9e2]">
                    {openPos.map((po) => (
                      <div key={po.id} className="p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-[#16191d]">
                            {po.poNumber} ({po.vendor.name})
                          </span>
                          <StatusBadge status={po.status} />
                        </div>
                        <div className="mt-2 space-y-1.5">
                          {po.items.map((item) => {
                            const rem = item.qtyOrdered - item.qtyReceived;
                            return (
                              <div key={item.id} className="flex items-center justify-between gap-2 rounded bg-[#f9f8f5] p-2 text-xs">
                                <div className="min-w-0">
                                  <div className="font-mono font-semibold text-[#16191d]">
                                    {item.part.partNumber}
                                  </div>
                                  <div className="truncate text-[#4f5663]">{item.part.name}</div>
                                </div>
                                {rem > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => prefillGrFromPo(po, item)}
                                    className="min-h-9 shrink-0 rounded bg-[#15803d] px-2.5 font-semibold text-white hover:bg-[#166534]"
                                  >
                                    Terima ({rem})
                                  </button>
                                ) : (
                                  <span className="font-mono text-[#15803d]">PENUH</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="border-b border-[#ebe9e2] px-4 py-3">
                  <h2 className="text-sm font-bold text-[#16191d]">
                    Antrean Material Request Terbuka
                  </h2>
                  <p className="text-xs text-[#4f5663]">
                    Klik item untuk langsung mengisi form Goods Issue
                  </p>
                </div>
                {mrs.length === 0 ? (
                  <div className="p-5 text-sm text-[#4f5663]">
                    Tidak ada MR terbuka yang menunggu pengeluaran barang.
                  </div>
                ) : (
                  <div className="divide-y divide-[#ebe9e2]">
                    {mrs.map((mr) => (
                      <div key={mr.id} className="p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-[#16191d]">
                            {mr.mrNumber} ({mr.workOrder.woNumber})
                          </span>
                          <StatusBadge status={mr.status} />
                        </div>
                        <div className="mt-2 space-y-1.5">
                          {mr.items.map((item) => {
                            const rem = item.qtyRequested - item.qtyIssued;
                            return (
                              <div key={item.id} className="flex items-center justify-between gap-2 rounded bg-[#f9f8f5] p-2 text-xs">
                                <div className="min-w-0">
                                  <div className="font-mono font-semibold text-[#16191d]">
                                    {item.part.partNumber}
                                  </div>
                                  <div className="truncate text-[#4f5663]">{item.part.name}</div>
                                </div>
                                {rem > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => prefillGiFromMr(mr, item)}
                                    className="min-h-9 shrink-0 rounded bg-[#d97706] px-2.5 font-semibold text-white hover:bg-[#b45309]"
                                  >
                                    Issue ({rem})
                                  </button>
                                ) : (
                                  <span className="font-mono text-[#15803d]">SELESAI</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </aside>
        </div>
      )}

      {/* Riwayat Cetak Slip Gudang Terakhir */}
      {!loading && !error && (
        <section className="rounded border border-[#d8d5cc] bg-white">
          <div className="border-b border-[#ebe9e2] px-4 py-3">
            <h2 className="text-sm font-bold text-[#16191d]">
              Riwayat {activeTab === "GI" ? "Goods Issue" : activeTab === "GR" ? "Goods Receipt" : "Material Return"} Terakhir (Siap Cetak)
            </h2>
          </div>
          <div className="divide-y divide-[#ebe9e2]">
            {activeTab === "GI" &&
              (recentGis.length === 0 ? (
                <div className="p-4 text-xs text-[#4f5663]">Belum ada transaksi GI.</div>
              ) : (
                recentGis.map((g) => (
                  <div key={g.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
                    <div>
                      <span className="font-mono font-bold text-[#16191d]">{g.giNumber}</span>{" "}
                      <span className="text-[#4f5663]">({g.workOrder.woNumber} | Mekanik: {g.receivedBy})</span>
                    </div>
                    <Link href={`/print/gi/${g.id}`} className="inline-flex min-h-9 items-center rounded border border-[#1c2229] px-3 font-semibold text-[#16191d] hover:bg-[#ebe9e2]">
                      Cetak GI
                    </Link>
                  </div>
                ))
              ))}
            {activeTab === "GR" &&
              (recentGrs.length === 0 ? (
                <div className="p-4 text-xs text-[#4f5663]">Belum ada transaksi GR.</div>
              ) : (
                recentGrs.map((g) => (
                  <div key={g.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
                    <div>
                      <span className="font-mono font-bold text-[#16191d]">{g.grNumber}</span>{" "}
                      <span className="text-[#4f5663]">({g.supplierName})</span>
                    </div>
                    <Link href={`/print/gr/${g.id}`} className="inline-flex min-h-9 items-center rounded border border-[#1c2229] px-3 font-semibold text-[#16191d] hover:bg-[#ebe9e2]">
                      Cetak GRN
                    </Link>
                  </div>
                ))
              ))}
            {activeTab === "RETURN" &&
              (recentRets.length === 0 ? (
                <div className="p-4 text-xs text-[#4f5663]">Belum ada transaksi Retur.</div>
              ) : (
                recentRets.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
                    <div>
                      <span className="font-mono font-bold text-[#16191d]">{r.returnNumber}</span>{" "}
                      <span className="text-[#4f5663]">({r.workOrder.woNumber})</span>
                    </div>
                    <Link href={`/print/return/${r.id}`} className="inline-flex min-h-9 items-center rounded border border-[#1c2229] px-3 font-semibold text-[#16191d] hover:bg-[#ebe9e2]">
                      Cetak Retur
                    </Link>
                  </div>
                ))
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
