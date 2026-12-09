"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";

interface VendorRow {
  id: string;
  code: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  leadTimeDays: number;
  _count: { purchaseOrders: number };
}

interface PartOption {
  id: string;
  partNumber: string;
  name: string;
  uom: string;
}

interface WoOption {
  id: string;
  woNumber: string;
  unit: { code: string } | null;
}

interface PrRow {
  id: string;
  prNumber: string;
  sourceType: string;
  requestedBy: string;
  status: string;
  approvedBy: string | null;
  createdAt: string;
  workOrder: { woNumber: string; unit: { code: string } | null } | null;
  items: Array<{
    id: string;
    qtyRequested: number;
    part: { id: string; partNumber: string; name: string; uom: string };
  }>;
  invitations?: Array<{
    id: string;
    deadlineAt: string | null;
    vendor: { id: string; code: string; name: string };
  }>;
  rfqQuotes: Array<{
    id: string;
    quotedPrice: string | null;
    leadTimeDays: number;
    warrantyNotes: string | null;
    fileName?: string | null;
    fileSize?: number | null;
    submittedBy?: string | null;
    isSelected: boolean;
    vendor: { id: string; code: string; name: string };
  }>;
  purchaseOrders: Array<{ id: string; poNumber: string; status: string; etaDate: string | null }>;
}

interface PoRow {
  id: string;
  poNumber: string;
  status: string;
  etaDate: string | null;
  createdBy: string;
  createdAt: string;
  vendor: { code: string; name: string };
  pr: { prNumber: string; workOrder: { woNumber: string } | null } | null;
  items: Array<{
    id: string;
    qtyOrdered: number;
    qtyReceived: number;
    part: { partNumber: string; name: string; uom: string };
  }>;
}

export default function ProcurementPage() {
  const [tab, setTab] = useState<"PR" | "PO" | "VENDOR">("PR");
  const [prs, setPrs] = useState<PrRow[]>([]);
  const [pos, setPos] = useState<PoRow[]>([]);
  const [vendors, setVendors] = useState<VendorRow[]>([]);
  const [parts, setParts] = useState<PartOption[]>([]);
  const [workOrders, setWorkOrders] = useState<WoOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [showAddPr, setShowAddPr] = useState(false);
  const [prForm, setPrForm] = useState({
    sourceType: "WO_INDENT" as "WO_INDENT" | "ROP_REPLENISH" | "MANUAL",
    workOrderId: "",
    requestedBy: "",
    partId: "",
    qtyRequested: "1",
    notes: "",
  });

  const [rfqTarget, setRfqTarget] = useState<PrRow | null>(null);
  const [inviteTarget, setInviteTarget] = useState<PrRow | null>(null);
  const [inviteVendorIds, setInviteVendorIds] = useState<string[]>([]);
  const [inviteDeadline, setInviteDeadline] = useState("");
  const [rfqForm, setRfqForm] = useState({
    vendorId: "",
    quotedPrice: "",
    leadTimeDays: "7",
    warrantyNotes: "",
  });

  const [poTargetPr, setPoTargetPr] = useState<PrRow | null>(null);
  const [poForm, setPoForm] = useState({
    vendorId: "",
    etaDate: "",
    createdBy: "",
    notes: "",
  });

  const [vendorForm, setVendorForm] = useState({
    code: "",
    name: "",
    contactPerson: "",
    phone: "",
    leadTimeDays: "7",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prRes, poRes, vRes, pRes, woRes] = await Promise.all([
        fetch("/api/procurement/pr", { cache: "no-store" }),
        fetch("/api/procurement/po", { cache: "no-store" }),
        fetch("/api/vendors", { cache: "no-store" }),
        fetch("/api/parts", { cache: "no-store" }),
        fetch("/api/work-orders", { cache: "no-store" }),
      ]);
      const [prJson, poJson, vJson, pJson, woJson] = await Promise.all([
        prRes.json(),
        poRes.json(),
        vRes.json(),
        pRes.json(),
        woRes.json(),
      ]);
      if (!prRes.ok) throw new Error(prJson.error || "Gagal memuat data Procurement.");
      setPrs(prJson.data);
      if (poRes.ok) setPos(poJson.data);
      if (vRes.ok) setVendors(vJson.data);
      if (pRes.ok) setParts(pJson.data);
      if (woRes.ok) setWorkOrders(woJson.data);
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
    if (!rfqTarget && !poTargetPr && !inviteTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setRfqTarget(null);
        setPoTargetPr(null);
        setInviteTarget(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rfqTarget, poTargetPr, inviteTarget]);

  async function handleCreatePr(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/procurement/pr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceType: prForm.sourceType,
          workOrderId: prForm.workOrderId || null,
          requestedBy: prForm.requestedBy,
          notes: prForm.notes,
          items: [{ partId: prForm.partId, qtyRequested: Number(prForm.qtyRequested) }],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal membuat PR.");
      setShowAddPr(false);
      setPrForm({ sourceType: "WO_INDENT", workOrderId: "", requestedBy: "", partId: "", qtyRequested: "1", notes: "" });
      setFeedback({ type: "ok", text: `Purchase Requisition ${json.data.prNumber} berhasil diajukan.` });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal membuat PR." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePrAction(prId: string, payload: Record<string, unknown>, okMsg: string) {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/procurement/pr/${prId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memproses PR.");
      setRfqTarget(null);
      setFeedback({ type: "ok", text: okMsg });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal memproses PR." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleInviteVendors(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteTarget) return;
    if (inviteVendorIds.length === 0) {
      setFeedback({ type: "err", text: "Pilih minimal 1 vendor untuk diundang." });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/procurement/pr/${inviteTarget.id}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorIds: inviteVendorIds,
          deadlineAt: inviteDeadline || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mengundang vendor.");
      setInviteTarget(null);
      setInviteVendorIds([]);
      setInviteDeadline("");
      setFeedback({
        type: "ok",
        text: `Undangan RFQ untuk ${inviteTarget.prNumber} terkirim ke ${inviteVendorIds.length} vendor di Vendor Portal.`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal mengundang vendor." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreatePo(e: React.FormEvent) {
    e.preventDefault();
    if (!poTargetPr) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/procurement/po", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prId: poTargetPr.id,
          vendorId: poForm.vendorId,
          etaDate: poForm.etaDate || null,
          createdBy: poForm.createdBy,
          notes: poForm.notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menerbitkan PO.");
      setPoTargetPr(null);
      setPoForm({ vendorId: "", etaDate: "", createdBy: "", notes: "" });
      setFeedback({ type: "ok", text: `Purchase Order ${json.data.poNumber} berhasil diterbitkan.` });
      setTab("PO");
      await loadAll();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal menerbitkan PO." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateVendor(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/vendors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...vendorForm,
          leadTimeDays: Number(vendorForm.leadTimeDays),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menambah vendor.");
      setVendorForm({ code: "", name: "", contactPerson: "", phone: "", leadTimeDays: "7" });
      setFeedback({ type: "ok", text: `Vendor ${json.data.name} berhasil didaftarkan.` });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal menambah vendor." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#d8d5cc] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
            Procurement (PR, RFQ Vendor & Purchase Order)
          </h1>
          <p className="mt-1 text-sm text-[#4f5663]">
            Kelola pengadaan spare part indent/ROP, bandingkan penawaran vendor, terbitkan PO beserta ETA, hingga terima di Gudang.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setTab("PR");
            setShowAddPr((v) => !v);
          }}
          className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309]"
        >
          {showAddPr ? "Tutup Form PR" : "+ Buat Purchase Requisition"}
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
        {[
          { key: "PR" as const, label: `Purchase Requisition & RFQ (${prs.length})` },
          { key: "PO" as const, label: `Purchase Order & ETA (${pos.length})` },
          { key: "VENDOR" as const, label: `Master Vendor (${vendors.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`min-h-11 rounded border px-4 text-sm font-semibold ${
              tab === t.key
                ? "border-[#1c2229] bg-[#1c2229] text-white"
                : "border-[#d8d5cc] bg-white text-[#4f5663] hover:bg-[#ebe9e2]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {showAddPr && tab === "PR" && (
        <form onSubmit={handleCreatePr} className="space-y-4 rounded border border-[#d8d5cc] bg-white p-5">
          <h2 className="text-base font-bold text-[#16191d]">Ajukan Purchase Requisition (PR)</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="pr-src" className="mb-1 block text-xs font-semibold">Sumber Kebutuhan *</label>
              <select id="pr-src" value={prForm.sourceType} onChange={(e) => setPrForm({ ...prForm, sourceType: e.target.value as "WO_INDENT" | "ROP_REPLENISH" | "MANUAL" })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                <option value="WO_INDENT">Indent Work Order</option>
                <option value="ROP_REPLENISH">Replenishment (Di bawah ROP)</option>
                <option value="MANUAL">Permintaan Manual</option>
              </select>
            </div>
            <div>
              <label htmlFor="pr-wo" className="mb-1 block text-xs font-semibold">Terkait Work Order (Opsional)</label>
              <select id="pr-wo" value={prForm.workOrderId} onChange={(e) => setPrForm({ ...prForm, workOrderId: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                <option value="">Stok Gudang Umum</option>
                {workOrders.map((w) => (
                  <option key={w.id} value={w.id}>{w.woNumber} ({w.unit?.code ?? "WS"})</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pr-part" className="mb-1 block text-xs font-semibold">Spare Part *</label>
              <select id="pr-part" required value={prForm.partId} onChange={(e) => setPrForm({ ...prForm, partId: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                <option value="">Pilih spare part...</option>
                {parts.map((p) => (
                  <option key={p.id} value={p.id}>{p.partNumber} | {p.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="pr-qty" className="mb-1 block text-xs font-semibold">Qty *</label>
                <input id="pr-qty" type="number" min="1" required value={prForm.qtyRequested} onChange={(e) => setPrForm({ ...prForm, qtyRequested: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
              </div>
              <div>
                <label htmlFor="pr-by" className="mb-1 block text-xs font-semibold">Pemohon *</label>
                <input id="pr-by" required placeholder="Nama" value={prForm.requestedBy} onChange={(e) => setPrForm({ ...prForm, requestedBy: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAddPr(false)} className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm">Batal</button>
            <button type="submit" disabled={submitting} className="min-h-11 rounded bg-[#d97706] px-5 text-sm font-semibold text-white">Kirim PR</button>
          </div>
        </form>
      )}

      {loading && (
        <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
          Memuat data Procurement...
        </div>
      )}

      {!loading && error && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-5 text-[#7f1d1d]">
          <p className="text-sm font-semibold">{error}</p>
        </div>
      )}

      {/* TAB PR & RFQ */}
      {!loading && !error && tab === "PR" && (
        <div className="space-y-4">
          {prs.length === 0 ? (
            <div className="rounded border border-[#d8d5cc] bg-white p-8 text-center text-sm text-[#4f5663]">
              Belum ada Purchase Requisition. Klik &quot;+ Buat Purchase Requisition&quot; untuk memulai pengadaan part.
            </div>
          ) : (
            prs.map((pr) => {
              const winningQuote = pr.rfqQuotes.find((q) => q.isSelected);
              return (
                <article key={pr.id} className="rounded border border-[#d8d5cc] bg-white p-4 sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#16191d]">{pr.prNumber}</span>
                        <StatusBadge status={pr.status} />
                        <span className="font-mono text-xs text-[#4f5663]">{pr.sourceType}</span>
                        {pr.workOrder && (
                          <span className="font-mono text-xs font-semibold text-[#b45309]">
                            WO: {pr.workOrder.woNumber}
                          </span>
                        )}
                      </div>
                      <ul className="mt-2 space-y-1 text-xs text-[#16191d]">
                        {pr.items.map((it) => (
                          <li key={it.id}>
                            <strong className="font-mono">{it.part.partNumber}</strong> {it.part.name} &times;{" "}
                            <strong className="font-mono">{it.qtyRequested} {it.part.uom}</strong>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-1 text-xs text-[#4f5663]">
                        Pemohon: {pr.requestedBy}
                        {pr.approvedBy ? ` | Approved oleh: ${pr.approvedBy}` : ""}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/print/pr/${pr.id}`}
                        className="inline-flex min-h-10 items-center rounded border border-[#d8d5cc] px-3 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
                      >
                        Cetak PR
                      </Link>
                      {pr.status === "SUBMITTED" && (
                        <button
                          type="button"
                          onClick={() =>
                            handlePrAction(pr.id, { action: "APPROVE", approvedBy: "SCM Manager" }, `PR ${pr.prNumber} disetujui.`)
                          }
                          className="min-h-10 rounded bg-[#15803d] px-3 text-xs font-semibold text-white"
                        >
                          Approve PR
                        </button>
                      )}
                      {(pr.status === "APPROVED" || pr.status === "RFQ_OPEN") && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setInviteTarget(pr);
                              setInviteVendorIds((pr.invitations ?? []).map((inv) => inv.vendor.id));
                              setInviteDeadline("");
                            }}
                            className="min-h-10 rounded bg-[#1c2229] px-3 text-xs font-semibold text-white hover:bg-[#27303a]"
                          >
                            Undang Vendor (Portal RFQ)
                          </button>
                          <button
                            type="button"
                            onClick={() => setRfqTarget(pr)}
                            className="min-h-10 rounded border border-[#1c2229] px-3 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
                          >
                            + Input Manual RFQ
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPoTargetPr(pr);
                              setPoForm({
                                vendorId: winningQuote?.vendor.id ?? "",
                                etaDate: "",
                                createdBy: "",
                                notes: "",
                              });
                            }}
                            className="min-h-10 rounded bg-[#d97706] px-3 text-xs font-semibold text-white hover:bg-[#b45309]"
                          >
                            Terbitkan PO
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {pr.invitations && pr.invitations.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-[#4f5663]">
                      <span className="font-semibold">Diundang di Vendor Portal:</span>
                      {pr.invitations.map((inv) => (
                        <span key={inv.id} className="rounded border border-[#d8d5cc] bg-[#f9f8f5] px-2 py-0.5 font-medium text-[#16191d]">
                          {inv.vendor.name}
                        </span>
                      ))}
                    </div>
                  )}

                  {pr.rfqQuotes.length > 0 && (
                    <div className="mt-4 border-t border-[#ebe9e2] pt-3">
                      <div className="mb-2 text-xs font-semibold uppercase text-[#4f5663]">
                        Perbandingan Penawaran Vendor (RFQ)
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {pr.rfqQuotes.map((q) => (
                          <div
                            key={q.id}
                            className={`rounded border p-3 text-xs ${
                              q.isSelected
                                ? "border-[#15803d] bg-[#dcfce7]"
                                : "border-[#ebe9e2] bg-[#f9f8f5]"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-[#16191d]">{q.vendor.name}</strong>
                              {q.isSelected ? (
                                <span className="font-mono text-[10px] font-bold text-[#14532d]">TERPILIH</span>
                              ) : (
                                pr.status !== "ORDERED" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handlePrAction(
                                        pr.id,
                                        { action: "SELECT_QUOTE", quoteId: q.id },
                                        `Vendor ${q.vendor.name} dipilih untuk ${pr.prNumber}.`
                                      )
                                    }
                                    className="rounded border border-[#1c2229] bg-white px-2 py-0.5 text-[11px] font-semibold"
                                  >
                                    Pilih
                                  </button>
                                )
                              )}
                            </div>
                            <div className="mt-1 text-[#4f5663]">
                              Lead Time: <strong className="font-mono">{q.leadTimeDays} hari</strong>
                              {q.quotedPrice ? ` | Info Harga: ${q.quotedPrice}` : ""}
                            </div>
                            {q.warrantyNotes && <div className="mt-0.5 text-[#4f5663]">Garansi: {q.warrantyNotes}</div>}
                            {q.fileName && (
                              <div className="mt-2">
                                <a
                                  href={`/api/procurement/quotes/${q.id}/file`}
                                  className="inline-flex min-h-8 items-center rounded border border-[#7a0000] bg-white px-2.5 text-[11px] font-semibold text-[#7a0000] hover:bg-[#fee2e2]"
                                >
                                  Unduh File: {q.fileName}
                                </a>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB PO & ETA */}
      {!loading && !error && tab === "PO" && (
        <div className="overflow-x-auto rounded border border-[#d8d5cc] bg-white">
          {pos.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#4f5663]">
              Belum ada Purchase Order diterbitkan. Terbitkan PO dari tab PR & RFQ.
            </div>
          ) : (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-[#d8d5cc] bg-[#f9f8f5] text-xs uppercase text-[#4f5663]">
                <tr>
                  <th className="px-4 py-3 font-semibold">No. PO & Ref PR</th>
                  <th className="px-4 py-3 font-semibold">Vendor</th>
                  <th className="px-4 py-3 font-semibold">Item & Progres GR</th>
                  <th className="px-4 py-3 font-semibold">ETA Tiba</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Cetak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe9e2]">
                {pos.map((po) => (
                  <tr key={po.id}>
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-[#16191d]">{po.poNumber}</div>
                      {po.pr && (
                        <div className="font-mono text-xs text-[#4f5663]">
                          {po.pr.prNumber}
                          {po.pr.workOrder ? ` (${po.pr.workOrder.woNumber})` : ""}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#16191d]">{po.vendor.name}</td>
                    <td className="px-4 py-3">
                      {po.items.map((it) => (
                        <div key={it.id} className="text-xs">
                          <span className="font-mono font-semibold">{it.part.partNumber}</span>{" "}
                          ({it.qtyReceived}/{it.qtyOrdered} {it.part.uom})
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#16191d]">
                      {po.etaDate ? new Date(po.etaDate).toLocaleDateString("id-ID") : "-"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={po.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/print/po/${po.id}`}
                        className="inline-flex min-h-9 items-center rounded border border-[#1c2229] px-3 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
                      >
                        Cetak PO
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* TAB VENDOR */}
      {!loading && !error && tab === "VENDOR" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form onSubmit={handleCreateVendor} className="space-y-3 rounded border border-[#d8d5cc] bg-white p-5 lg:col-span-5">
            <h2 className="text-base font-bold text-[#16191d]">Daftar Vendor Baru</h2>
            <div>
              <label htmlFor="v-code" className="mb-1 block text-xs font-semibold">Kode Vendor *</label>
              <input id="v-code" required placeholder="VND-UT01" value={vendorForm.code} onChange={(e) => setVendorForm({ ...vendorForm, code: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="v-name" className="mb-1 block text-xs font-semibold">Nama Perusahaan Vendor *</label>
              <input id="v-name" required placeholder="PT United Tractors Tbk" value={vendorForm.name} onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="v-cp" className="mb-1 block text-xs font-semibold">PIC / Sales</label>
                <input id="v-cp" placeholder="Nama PIC" value={vendorForm.contactPerson} onChange={(e) => setVendorForm({ ...vendorForm, contactPerson: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
              </div>
              <div>
                <label htmlFor="v-lt" className="mb-1 block text-xs font-semibold">Lead Time (Hari)</label>
                <input id="v-lt" type="number" min="1" value={vendorForm.leadTimeDays} onChange={(e) => setVendorForm({ ...vendorForm, leadTimeDays: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
              </div>
            </div>
            <div>
              <label htmlFor="v-ph" className="mb-1 block text-xs font-semibold">No. Telepon / WA</label>
              <input id="v-ph" placeholder="0812..." value={vendorForm.phone} onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <button type="submit" disabled={submitting} className="min-h-11 w-full rounded bg-[#1c2229] text-sm font-semibold text-white">Simpan Vendor</button>
          </form>

          <div className="rounded border border-[#d8d5cc] bg-white lg:col-span-7">
            <div className="border-b border-[#ebe9e2] px-4 py-3">
              <h2 className="text-sm font-bold text-[#16191d]">Master Vendor Terdaftar</h2>
            </div>
            {vendors.length === 0 ? (
              <div className="p-6 text-sm text-[#4f5663]">Belum ada vendor terdaftar.</div>
            ) : (
              <div className="divide-y divide-[#ebe9e2]">
                {vendors.map((v) => (
                  <div key={v.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div>
                      <div className="font-mono text-xs font-bold text-[#b45309]">{v.code}</div>
                      <div className="font-semibold text-[#16191d]">{v.name}</div>
                      <div className="text-xs text-[#4f5663]">
                        {v.contactPerson || "-"} | {v.phone || "-"}
                      </div>
                    </div>
                    <div className="text-right font-mono text-xs text-[#4f5663]">
                      <div>Est: {v.leadTimeDays} hari</div>
                      <div>{v._count.purchaseOrders} PO</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Undang Vendor ke Portal RFQ */}
      {inviteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="inv-modal-title">
          <form onSubmit={handleInviteVendors} className="w-full max-w-md rounded border border-[#d8d5cc] bg-white p-5">
            <h2 id="inv-modal-title" className="text-base font-bold text-[#16191d]">
              Undang Vendor ke RFQ: <span className="font-mono">{inviteTarget.prNumber}</span>
            </h2>
            <p className="mt-1 text-xs text-[#4f5663]">
              Hanya vendor yang dicentang yang dapat melihat permintaan quotation ini di Vendor Portal mereka (Blind RFQ).
            </p>
            <div className="mt-4 space-y-3">
              <div className="max-h-52 space-y-1.5 overflow-y-auto rounded border border-[#d8d5cc] p-3">
                {vendors.length === 0 ? (
                  <div className="text-xs text-[#4f5663]">Belum ada vendor terdaftar di Master Vendor.</div>
                ) : (
                  vendors.map((v) => {
                    const checked = inviteVendorIds.includes(v.id);
                    return (
                      <label key={v.id} className="flex items-center gap-2 text-xs font-medium text-[#16191d]">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) setInviteVendorIds((prev) => [...prev, v.id]);
                            else setInviteVendorIds((prev) => prev.filter((id) => id !== v.id));
                          }}
                          className="h-4 w-4"
                        />
                        <span>{v.name}</span>
                        <span className="font-mono text-[11px] text-[#4f5663]">({v.code})</span>
                      </label>
                    );
                  })
                )}
              </div>
              <div>
                <label htmlFor="inv-dl" className="mb-1 block text-xs font-semibold">Batas Waktu Penawaran (Opsional)</label>
                <input
                  id="inv-dl"
                  type="date"
                  value={inviteDeadline}
                  onChange={(e) => setInviteDeadline(e.target.value)}
                  className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setInviteTarget(null)} className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm">Batal</button>
              <button type="submit" disabled={submitting} className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white">
                {submitting ? "Mengirim..." : "Kirim Undangan RFQ"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Input RFQ Quote */}
      {rfqTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="rfq-modal-title">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handlePrAction(
                rfqTarget.id,
                {
                  action: "ADD_QUOTE",
                  vendorId: rfqForm.vendorId,
                  quotedPrice: rfqForm.quotedPrice,
                  leadTimeDays: Number(rfqForm.leadTimeDays),
                  warrantyNotes: rfqForm.warrantyNotes,
                },
                `Penawaran vendor untuk ${rfqTarget.prNumber} berhasil ditambahkan.`
              );
            }}
            className="w-full max-w-md rounded border border-[#d8d5cc] bg-white p-5"
          >
            <h2 id="rfq-modal-title" className="text-base font-bold text-[#16191d]">
              Input Penawaran RFQ: <span className="font-mono">{rfqTarget.prNumber}</span>
            </h2>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="q-vendor" className="mb-1 block text-xs font-semibold">Pilih Vendor *</label>
                <select id="q-vendor" required value={rfqForm.vendorId} onChange={(e) => setRfqForm({ ...rfqForm, vendorId: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                  <option value="">Pilih vendor...</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>{v.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="q-price" className="mb-1 block text-xs font-semibold">Info Harga (Opsional)</label>
                  <input id="q-price" placeholder="Misal: Rp 450.000/pcs" value={rfqForm.quotedPrice} onChange={(e) => setRfqForm({ ...rfqForm, quotedPrice: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="q-lt" className="mb-1 block text-xs font-semibold">Lead Time (Hari) *</label>
                  <input id="q-lt" type="number" min="1" required value={rfqForm.leadTimeDays} onChange={(e) => setRfqForm({ ...rfqForm, leadTimeDays: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
                </div>
              </div>
              <div>
                <label htmlFor="q-war" className="mb-1 block text-xs font-semibold">Catatan Garansi / Kualitas</label>
                <input id="q-war" placeholder="OEM Original / Garansi 3 bulan" value={rfqForm.warrantyNotes} onChange={(e) => setRfqForm({ ...rfqForm, warrantyNotes: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setRfqTarget(null)} className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm">Batal</button>
              <button type="submit" disabled={submitting} className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white">Simpan Penawaran</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Terbitkan PO */}
      {poTargetPr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="po-modal-title">
          <form onSubmit={handleCreatePo} className="w-full max-w-md rounded border border-[#d8d5cc] bg-white p-5">
            <h2 id="po-modal-title" className="text-base font-bold text-[#16191d]">
              Terbitkan PO dari <span className="font-mono">{poTargetPr.prNumber}</span>
            </h2>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="po-vendor" className="mb-1 block text-xs font-semibold">Vendor Pemenang *</label>
                <select id="po-vendor" required value={poForm.vendorId} onChange={(e) => setPoForm({ ...poForm, vendorId: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
                  <option value="">Pilih vendor...</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>{v.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="po-eta" className="mb-1 block text-xs font-semibold">Estimasi Tanggal Tiba (ETA)</label>
                <input id="po-eta" type="date" value={poForm.etaDate} onChange={(e) => setPoForm({ ...poForm, etaDate: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
              </div>
              <div>
                <label htmlFor="po-by" className="mb-1 block text-xs font-semibold">Petugas Purchasing *</label>
                <input id="po-by" required placeholder="Nama purchasing officer" value={poForm.createdBy} onChange={(e) => setPoForm({ ...poForm, createdBy: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setPoTargetPr(null)} className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm">Batal</button>
              <button type="submit" disabled={submitting} className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white">Terbitkan PO</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
