"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";

interface UnitOption {
  id: string;
  code: string;
  name: string;
  model: string;
}

interface PartOption {
  id: string;
  partNumber: string;
  name: string;
  uom: string;
  qtyAvailable: number;
}

interface WorkOrderRow {
  id: string;
  woNumber: string;
  type: string;
  priority: string;
  status: string;
  title: string;
  description: string | null;
  isEmergency: boolean;
  postApprovalStatus: string;
  assignedMechanic: string | null;
  openedBy: string;
  openedAt: string;
  unit: { id: string; code: string; name: string; model: string } | null;
  materialRequests: Array<{
    id: string;
    mrNumber: string;
    status: string;
    items: Array<{
      id: string;
      qtyRequested: number;
      qtyReserved: number;
      qtyIssued: number;
      qtyIndent: number;
      part: { partNumber: string; name: string; uom: string };
    }>;
  }>;
}

export default function WorkOrdersPage() {
  const [workOrders, setWorkOrders] = useState<WorkOrderRow[]>([]);
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [parts, setParts] = useState<PartOption[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [woForm, setWoForm] = useState({
    unitId: "",
    type: "CORRECTIVE",
    priority: "NORMAL",
    title: "",
    description: "",
    assignedMechanic: "",
    openedBy: "",
    isEmergency: false,
  });

  const [mrTargetWo, setMrTargetWo] = useState<WorkOrderRow | null>(null);
  const [mrForm, setMrForm] = useState({
    requestedBy: "",
    partId: "",
    qtyRequested: "1",
    notes: "",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [woRes, unitRes, partRes] = await Promise.all([
        fetch(`/api/work-orders?status=${statusFilter}`, { cache: "no-store" }),
        fetch("/api/units", { cache: "no-store" }),
        fetch("/api/parts", { cache: "no-store" }),
      ]);
      const [woJson, unitJson, partJson] = await Promise.all([
        woRes.json(),
        unitRes.json(),
        partRes.json(),
      ]);
      if (!woRes.ok) throw new Error(woJson.error || "Gagal memuat Work Order.");
      setWorkOrders(woJson.data);
      if (unitRes.ok) setUnits(unitJson.data);
      if (partRes.ok) setParts(partJson.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!mrTargetWo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMrTargetWo(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mrTargetWo]);

  async function handleCreateWo(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setActionMsg(null);
    try {
      const res = await fetch("/api/work-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...woForm,
          unitId: woForm.type === "WORKSHOP_CONSUMABLE" ? null : woForm.unitId,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal membuat Work Order.");
      setShowCreate(false);
      setWoForm({
        unitId: "",
        type: "CORRECTIVE",
        priority: "NORMAL",
        title: "",
        description: "",
        assignedMechanic: "",
        openedBy: "",
        isEmergency: false,
      });
      await loadAll();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : "Gagal membuat WO.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateMr(e: React.FormEvent) {
    e.preventDefault();
    if (!mrTargetWo) return;
    setSubmitting(true);
    setActionMsg(null);
    try {
      const res = await fetch("/api/material-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workOrderId: mrTargetWo.id,
          requestedBy: mrForm.requestedBy,
          notes: mrForm.notes,
          items: [
            {
              partId: mrForm.partId,
              qtyRequested: Number(mrForm.qtyRequested),
            },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal membuat Material Request.");
      setMrTargetWo(null);
      setMrForm({ requestedBy: "", partId: "", qtyRequested: "1", notes: "" });
      await loadAll();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : "Gagal menyimpan MR.");
    } finally {
      setSubmitting(false);
    }
  }

  async function updateWo(id: string, payload: Record<string, unknown>) {
    setActionMsg(null);
    try {
      const res = await fetch(`/api/work-orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memperbarui WO.");
      await loadAll();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : "Gagal memperbarui status.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#d8d5cc] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
            Work Order & Material Request
          </h1>
          <p className="mt-1 text-sm text-[#4f5663]">
            Kontrol Strict WO-Driven: setiap permintaan dan pengeluaran spare part wajib terikat ke WO.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setWoForm((prev) => ({ ...prev, type: "EMERGENCY", isEmergency: true, priority: "CRITICAL" }));
              setShowCreate(true);
            }}
            className="min-h-11 rounded bg-[#b91c1c] px-4 text-sm font-semibold text-white hover:bg-[#991b1b]"
          >
            Buat Emergency WO
          </button>
          <button
            type="button"
            onClick={() => {
              setWoForm((prev) => ({ ...prev, type: "CORRECTIVE", isEmergency: false, priority: "NORMAL" }));
              setShowCreate((v) => !v);
            }}
            className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309]"
          >
            {showCreate ? "Tutup Form" : "Buat WO Reguler"}
          </button>
        </div>
      </div>

      {actionMsg && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-3 text-sm text-[#7f1d1d]">
          {actionMsg}
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreateWo} className="rounded border border-[#d8d5cc] bg-white p-5">
          <h2 className="mb-4 text-base font-bold text-[#16191d]">
            {woForm.isEmergency ? "Buka Emergency Work Order (Jalur Darurat)" : "Buka Work Order Baru"}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="wo-type" className="mb-1 block text-xs font-semibold text-[#16191d]">
                Tipe WO *
              </label>
              <select
                id="wo-type"
                value={woForm.type}
                onChange={(e) =>
                  setWoForm({
                    ...woForm,
                    type: e.target.value,
                    isEmergency: e.target.value === "EMERGENCY",
                  })
                }
                className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm"
              >
                <option value="CORRECTIVE">Corrective / Breakdown</option>
                <option value="EMERGENCY">Emergency Breakdown (Jalur Darurat)</option>
                <option value="PM">Preventive Maintenance (PM)</option>
                <option value="BACKLOG">Backlog</option>
                <option value="OVERHAUL">Major Overhaul</option>
                <option value="WORKSHOP_CONSUMABLE">Workshop Consumable (Tanpa Unit)</option>
              </select>
            </div>
            <div>
              <label htmlFor="wo-unit" className="mb-1 block text-xs font-semibold text-[#16191d]">
                Unit Alat Berat {woForm.type === "WORKSHOP_CONSUMABLE" ? "(Opsional)" : "*"}
              </label>
              <select
                id="wo-unit"
                required={woForm.type !== "WORKSHOP_CONSUMABLE"}
                disabled={woForm.type === "WORKSHOP_CONSUMABLE"}
                value={woForm.unitId}
                onChange={(e) => setWoForm({ ...woForm, unitId: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm disabled:bg-[#f4f3ef]"
              >
                <option value="">Pilih unit...</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.code} ({u.model})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="wo-opener" className="mb-1 block text-xs font-semibold text-[#16191d]">
                Dibuat Oleh *
              </label>
              <input
                id="wo-opener"
                required
                placeholder="Nama planner / foreman"
                value={woForm.openedBy}
                onChange={(e) => setWoForm({ ...woForm, openedBy: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="wo-title" className="mb-1 block text-xs font-semibold text-[#16191d]">
                Judul Pekerjaan / Keluhan *
              </label>
              <input
                id="wo-title"
                required
                placeholder="Misal: Ganti hose boom cylinder bocor atau PM 500 HM"
                value={woForm.title}
                onChange={(e) => setWoForm({ ...woForm, title: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="wo-mech" className="mb-1 block text-xs font-semibold text-[#16191d]">
                Mekanik Ditugaskan
              </label>
              <input
                id="wo-mech"
                placeholder="Nama mekanik"
                value={woForm.assignedMechanic}
                onChange={(e) => setWoForm({ ...woForm, assignedMechanic: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm font-medium text-[#16191d]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-11 rounded bg-[#d97706] px-5 text-sm font-semibold text-white hover:bg-[#b45309] disabled:opacity-60"
            >
              {submitting ? "Menyimpan..." : "Terbitkan WO"}
            </button>
          </div>
        </form>
      )}

      {/* Filter Status */}
      <div className="flex flex-wrap gap-1.5">
        {["ALL", "OPEN", "WAITING_PART", "IN_PROGRESS", "COMPLETED", "CLOSED"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`min-h-10 rounded border px-3 font-mono text-xs font-semibold ${
              statusFilter === st
                ? "border-[#1c2229] bg-[#1c2229] text-white"
                : "border-[#d8d5cc] bg-white text-[#4f5663] hover:bg-[#ebe9e2]"
            }`}
          >
            {st.replaceAll("_", " ")}
          </button>
        ))}
      </div>

      {loading && (
        <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
          Memuat daftar Work Order...
        </div>
      )}

      {!loading && error && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-5 text-[#7f1d1d]">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={loadAll}
            className="mt-3 min-h-11 rounded bg-[#7f1d1d] px-4 text-sm font-semibold text-white"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {!loading && !error && workOrders.length === 0 && (
        <div className="rounded border border-[#d8d5cc] bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#16191d]">Tidak ada Work Order pada filter ini</p>
          <p className="mt-1 text-sm text-[#4f5663]">
            Buat Work Order baru untuk memulai pencatatan perbaikan dan permintaan spare part ke SCM.
          </p>
        </div>
      )}

      {!loading && !error && workOrders.length > 0 && (
        <div className="space-y-4">
          {workOrders.map((wo) => (
            <article key={wo.id} className="rounded border border-[#d8d5cc] bg-white p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#16191d]">{wo.woNumber}</span>
                    <StatusBadge status={wo.status} />
                    {wo.isEmergency && <StatusBadge status="EMERGENCY" />}
                    {wo.isEmergency && wo.postApprovalStatus === "PENDING" && (
                      <StatusBadge status="PENDING" />
                    )}
                    <span className="font-mono text-xs text-[#4f5663]">
                      {wo.unit ? `${wo.unit.code} (${wo.unit.model})` : "WORKSHOP CONSUMABLE"}
                    </span>
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-[#16191d]">{wo.title}</h2>
                  <div className="mt-1 text-xs text-[#4f5663]">
                    Dibuat oleh: {wo.openedBy}
                    {wo.assignedMechanic ? ` | Mekanik: ${wo.assignedMechanic}` : ""}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/print/wo/${wo.id}`}
                    className="inline-flex min-h-10 items-center rounded border border-[#d8d5cc] px-3 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
                  >
                    Cetak WO
                  </Link>
                  {wo.status !== "CLOSED" && (
                    <button
                      type="button"
                      onClick={() => {
                        setActionMsg(null);
                        setMrTargetWo(wo);
                      }}
                      className="min-h-10 rounded border border-[#d97706] px-3 text-xs font-semibold text-[#b45309] hover:bg-[#fef3c7]"
                    >
                      + Minta Part (MR)
                    </button>
                  )}
                  {wo.isEmergency && wo.postApprovalStatus === "PENDING" && (
                    <button
                      type="button"
                      onClick={() => updateWo(wo.id, { approveEmergencyBy: "Plant Supervisor" })}
                      className="min-h-10 rounded bg-[#15803d] px-3 text-xs font-semibold text-white hover:bg-[#166534]"
                    >
                      Approve Emergency
                    </button>
                  )}
                  {wo.status === "IN_PROGRESS" && (
                    <button
                      type="button"
                      onClick={() => updateWo(wo.id, { status: "COMPLETED" })}
                      className="min-h-10 rounded border border-[#1c2229] px-3 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
                    >
                      Selesai Perbaikan
                    </button>
                  )}
                  {(wo.status === "COMPLETED" || wo.status === "OPEN") && (
                    <button
                      type="button"
                      onClick={() => updateWo(wo.id, { status: "CLOSED" })}
                      className="min-h-10 rounded bg-[#1c2229] px-3 text-xs font-semibold text-white hover:bg-[#27303a]"
                    >
                      Tutup WO (Unit Ready)
                    </button>
                  )}
                </div>
              </div>

              {wo.materialRequests.length > 0 && (
                <div className="mt-4 border-t border-[#ebe9e2] pt-3">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#4f5663]">
                    Material Request Terkait
                  </div>
                  <div className="space-y-2">
                    {wo.materialRequests.map((mr) => (
                      <div key={mr.id} className="rounded bg-[#f9f8f5] p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-[#16191d]">{mr.mrNumber}</span>
                          <StatusBadge status={mr.status} />
                        </div>
                        <ul className="mt-1.5 space-y-1">
                          {mr.items.map((it) => (
                            <li key={it.id} className="flex flex-wrap justify-between gap-2 text-[#4f5663]">
                              <span>
                                <strong className="font-mono text-[#16191d]">{it.part.partNumber}</strong>{" "}
                                {it.part.name}
                              </span>
                              <span className="font-mono tabular-nums">
                                Minta: {it.qtyRequested} | Reservasi: {it.qtyReserved} | Keluar: {it.qtyIssued}
                                {it.qtyIndent > 0 ? ` | Indent: ${it.qtyIndent}` : ""} {it.part.uom}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Modal Ajukan Material Request */}
      {mrTargetWo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mr-modal-title"
        >
          <form onSubmit={handleCreateMr} className="w-full max-w-md rounded border border-[#d8d5cc] bg-white p-5">
            <h2 id="mr-modal-title" className="text-base font-bold text-[#16191d]">
              Buat Material Request untuk <span className="font-mono">{mrTargetWo.woNumber}</span>
            </h2>
            <p className="mt-1 text-xs text-[#4f5663]">
              Stok yang tersedia di gudang akan otomatis di-reserve. Kekurangan stok tercatat sebagai Indent.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="mr-part" className="mb-1 block text-xs font-semibold text-[#16191d]">
                  Pilih Spare Part *
                </label>
                <select
                  id="mr-part"
                  required
                  value={mrForm.partId}
                  onChange={(e) => setMrForm({ ...mrForm, partId: e.target.value })}
                  className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm"
                >
                  <option value="">Pilih spare part...</option>
                  {parts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.partNumber} | {p.name} (Avail: {p.qtyAvailable} {p.uom})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="mr-qty" className="mb-1 block text-xs font-semibold text-[#16191d]">
                  Jumlah Diminta *
                </label>
                <input
                  id="mr-qty"
                  type="number"
                  min="1"
                  required
                  value={mrForm.qtyRequested}
                  onChange={(e) => setMrForm({ ...mrForm, qtyRequested: e.target.value })}
                  className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="mr-by" className="mb-1 block text-xs font-semibold text-[#16191d]">
                  Pemohon (Mekanik / Planner) *
                </label>
                <input
                  id="mr-by"
                  required
                  placeholder="Nama pemohon"
                  value={mrForm.requestedBy}
                  onChange={(e) => setMrForm({ ...mrForm, requestedBy: e.target.value })}
                  className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMrTargetWo(null)}
                className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm font-medium text-[#16191d]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309] disabled:opacity-60"
              >
                {submitting ? "Memproses..." : "Kirim MR & Reserve Stok"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
