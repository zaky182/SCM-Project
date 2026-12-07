"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";

interface DashboardData {
  summary: {
    totalUnits: number;
    readyUnits: number;
    breakdownUnits: number;
    maintenanceUnits: number;
    activeWoCount: number;
    waitingPartWoCount: number;
    pendingPostApprovalCount: number;
    openMrCount: number;
    lowStockCount: number;
    pmDueCount: number;
  };
  activeWorkOrders: Array<{
    id: string;
    woNumber: string;
    title: string;
    type: string;
    status: string;
    isEmergency: boolean;
    postApprovalStatus: string;
    openedAt: string;
    unit: { code: string; name: string } | null;
  }>;
  pendingPostApproval: Array<{
    id: string;
    woNumber: string;
    title: string;
    unit: { code: string; name: string } | null;
  }>;
  openMaterialRequests: Array<{
    id: string;
    mrNumber: string;
    status: string;
    isUrgent: boolean;
    requestedBy: string;
    workOrder: {
      woNumber: string;
      unit: { code: string } | null;
    };
    items: Array<{
      id: string;
      qtyRequested: number;
      qtyReserved: number;
      qtyIssued: number;
      qtyIndent: number;
      part: { partNumber: string; name: string; uom: string };
    }>;
  }>;
  lowStockParts: Array<{
    id: string;
    partNumber: string;
    name: string;
    uom: string;
    binCode: string;
    qtyAvailable: number;
    reorderPoint: number;
  }>;
  pmDueUnits: Array<{
    id: string;
    code: string;
    name: string;
    currentHm: number;
    nextPmHm: number | null;
  }>;
  recentLedger: Array<{
    id: string;
    movementType: string;
    qtyDelta: number;
    balanceAfter: number;
    refNumber: string;
    createdAt: string;
    part: { partNumber: string; name: string; uom: string };
  }>;
}

export default function ControlTowerPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memuat data Control Tower.");
      }
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan koneksi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#d8d5cc] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
            Control Tower Operasional
          </h1>
          <p className="mt-1 text-sm text-[#4f5663]">
            Antrean prioritas Dept. Plant dan Dept. SCM untuk keputusan shift berjalan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/plant/work-orders"
            className="inline-flex min-h-11 items-center rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309]"
          >
            Buat Work Order
          </Link>
          <Link
            href="/scm/warehouse"
            className="inline-flex min-h-11 items-center rounded border border-[#1c2229] bg-white px-4 text-sm font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
          >
            Proses GR / GI Gudang
          </Link>
        </div>
      </div>

      {loading && (
        <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
          Memuat antrean Work Order, Material Request, dan status stok dari PostgreSQL...
        </div>
      )}

      {!loading && error && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-5 text-[#7f1d1d]">
          <h2 className="text-sm font-bold">Gagal memuat data operasional</h2>
          <p className="mt-1 text-sm">{error}</p>
          <button
            type="button"
            onClick={loadData}
            className="mt-3 min-h-11 rounded bg-[#7f1d1d] px-4 text-sm font-semibold text-white hover:bg-[#991b1b]"
          >
            Coba Muat Ulang
          </button>
        </div>
      )}

      {!loading && !error && data && (
        <>
          {data.pendingPostApproval.length > 0 && (
            <section
              aria-label="Peringatan Emergency WO"
              className="rounded border border-[#fca5a5] bg-[#fee2e2] p-4"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#7f1d1d]">
                    {data.pendingPostApproval.length} Emergency WO menunggu Post-Approval
                  </h2>
                  <p className="text-xs text-[#7f1d1d]">
                    Jalur darurat aktif. Plant Supervisor/Manager wajib verifikasi sebelum WO ditutup.
                  </p>
                </div>
                <Link
                  href="/plant/work-orders"
                  className="inline-flex min-h-11 items-center rounded bg-[#b91c1c] px-4 text-sm font-semibold text-white hover:bg-[#991b1b]"
                >
                  Tinjau Emergency WO
                </Link>
              </div>
            </section>
          )}

          {/* Ringkasan Kondisi Armada & Gudang (angka 100% dari DB) */}
          <section aria-label="Ringkasan status real-time" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="rounded border border-[#d8d5cc] bg-white p-4">
              <div className="text-xs font-medium text-[#4f5663]">Unit Ready / Total</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#16191d]">
                {data.summary.readyUnits} / {data.summary.totalUnits}
              </div>
              <div className="mt-1 text-xs text-[#4f5663]">
                Breakdown: <span className="font-semibold text-[#b91c1c]">{data.summary.breakdownUnits}</span>
              </div>
            </div>
            <div className="rounded border border-[#d8d5cc] bg-white p-4">
              <div className="text-xs font-medium text-[#4f5663]">WO Aktif</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#16191d]">
                {data.summary.activeWoCount}
              </div>
              <div className="mt-1 text-xs text-[#4f5663]">
                Waiting Part: <span className="font-semibold text-[#b45309]">{data.summary.waitingPartWoCount}</span>
              </div>
            </div>
            <div className="rounded border border-[#d8d5cc] bg-white p-4">
              <div className="text-xs font-medium text-[#4f5663]">Antrean MR Gudang</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#16191d]">
                {data.summary.openMrCount}
              </div>
              <div className="mt-1 text-xs text-[#4f5663]">Menunggu Goods Issue / Indent</div>
            </div>
            <div className="rounded border border-[#d8d5cc] bg-white p-4">
              <div className="text-xs font-medium text-[#4f5663]">Part di Bawah ROP</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#b91c1c]">
                {data.summary.lowStockCount}
              </div>
              <div className="mt-1 text-xs text-[#4f5663]">Perlu pengadaan ulang</div>
            </div>
            <div className="col-span-2 rounded border border-[#d8d5cc] bg-white p-4 lg:col-span-1">
              <div className="text-xs font-medium text-[#4f5663]">PM Mendekati Batas</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#16191d]">
                {data.summary.pmDueCount}
              </div>
              <div className="mt-1 text-xs text-[#4f5663]">Sisa kurang dari 50 HM</div>
            </div>
          </section>

          {/* Dua Antrean Kerja Utama: Plant vs SCM */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Kolom Plant: Work Order Aktif */}
            <section className="rounded border border-[#d8d5cc] bg-white lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[#ebe9e2] px-4 py-3">
                <div>
                  <h2 className="text-sm font-bold text-[#16191d]">
                    Work Order Aktif (Dept. Plant)
                  </h2>
                  <p className="text-xs text-[#4f5663]">
                    Diurutkan dari Emergency dan terbaru
                  </p>
                </div>
                <Link href="/plant/work-orders" className="text-xs font-semibold text-[#b45309] hover:underline">
                  Lihat semua WO
                </Link>
              </div>
              {data.activeWorkOrders.length === 0 ? (
                <div className="p-6 text-sm text-[#4f5663]">
                  Belum ada Work Order aktif. Buat WO baru saat ada jadwal servis atau laporan breakdown.
                </div>
              ) : (
                <div className="divide-y divide-[#ebe9e2]">
                  {data.activeWorkOrders.map((wo) => (
                    <div key={wo.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#16191d]">
                            {wo.woNumber}
                          </span>
                          <span className="font-mono text-xs text-[#4f5663]">
                            {wo.unit ? wo.unit.code : "WORKSHOP"}
                          </span>
                          {wo.isEmergency && <StatusBadge status="EMERGENCY" />}
                        </div>
                        <div className="mt-0.5 truncate text-sm font-medium text-[#16191d]">
                          {wo.title}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <StatusBadge status={wo.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Kolom SCM: Antrean MR & Low Stock */}
            <div className="space-y-6 lg:col-span-5">
              <section className="rounded border border-[#d8d5cc] bg-white">
                <div className="flex items-center justify-between border-b border-[#ebe9e2] px-4 py-3">
                  <div>
                    <h2 className="text-sm font-bold text-[#16191d]">
                      Antrean Material Request (Dept. SCM)
                    </h2>
                    <p className="text-xs text-[#4f5663]">
                      Permintaan part terikat WO yang perlu dikeluarkan
                    </p>
                  </div>
                  <Link href="/scm/warehouse" className="text-xs font-semibold text-[#b45309] hover:underline">
                    Buka Gudang
                  </Link>
                </div>
                {data.openMaterialRequests.length === 0 ? (
                  <div className="p-5 text-sm text-[#4f5663]">
                    Tidak ada antrean MR terbuka saat ini.
                  </div>
                ) : (
                  <div className="divide-y divide-[#ebe9e2]">
                    {data.openMaterialRequests.map((mr) => (
                      <div key={mr.id} className="px-4 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-mono text-xs font-bold text-[#16191d]">
                            {mr.mrNumber}{" "}
                            <span className="font-normal text-[#4f5663]">
                              ({mr.workOrder.woNumber})
                            </span>
                          </div>
                          <StatusBadge status={mr.status} />
                        </div>
                        <ul className="mt-1.5 space-y-0.5 text-xs text-[#4f5663]">
                          {mr.items.map((it) => (
                            <li key={it.id} className="flex justify-between gap-2">
                              <span className="truncate">
                                <span className="font-mono text-[#16191d]">{it.part.partNumber}</span>{" "}
                                {it.part.name}
                              </span>
                              <span className="shrink-0 font-mono tabular-nums">
                                {it.qtyIssued}/{it.qtyRequested} {it.part.uom}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded border border-[#d8d5cc] bg-white">
                <div className="flex items-center justify-between border-b border-[#ebe9e2] px-4 py-3">
                  <h2 className="text-sm font-bold text-[#16191d]">
                    Stok di Bawah Reorder Point (ROP)
                  </h2>
                  <Link href="/scm/parts" className="text-xs font-semibold text-[#b45309] hover:underline">
                    Katalog Part
                  </Link>
                </div>
                {data.lowStockParts.length === 0 ? (
                  <div className="p-5 text-sm text-[#4f5663]">
                    Semua stok spare part berada di atas batas ROP.
                  </div>
                ) : (
                  <div className="divide-y divide-[#ebe9e2]">
                    {data.lowStockParts.slice(0, 6).map((p) => (
                      <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                        <div className="min-w-0">
                          <div className="font-mono font-semibold text-[#16191d]">{p.partNumber}</div>
                          <div className="truncate text-[#4f5663]">{p.name}</div>
                        </div>
                        <div className="shrink-0 text-right font-mono tabular-nums">
                          <div className="font-bold text-[#b91c1c]">
                            Avail: {p.qtyAvailable} {p.uom}
                          </div>
                          <div className="text-[#4f5663]">ROP: {p.reorderPoint}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>

          {/* Mutasi Stok Terakhir */}
          <section className="rounded border border-[#d8d5cc] bg-white">
            <div className="flex items-center justify-between border-b border-[#ebe9e2] px-4 py-3">
              <h2 className="text-sm font-bold text-[#16191d]">
                Mutasi Kartu Stok Terakhir
              </h2>
              <Link href="/scm/ledger" className="text-xs font-semibold text-[#b45309] hover:underline">
                Buka Kartu Stok Lengkap
              </Link>
            </div>
            {data.recentLedger.length === 0 ? (
              <div className="p-5 text-sm text-[#4f5663]">
                Belum ada transaksi barang masuk atau keluar tercatat.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#ebe9e2] bg-[#f9f8f5] text-[#4f5663]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Dokumen</th>
                      <th className="px-4 py-2.5 font-semibold">Tipe</th>
                      <th className="px-4 py-2.5 font-semibold">Spare Part</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Mutasi</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Saldo Akhir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebe9e2]">
                    {data.recentLedger.map((entry) => (
                      <tr key={entry.id}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#16191d]">
                          {entry.refNumber}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={entry.movementType} />
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="font-mono font-medium">{entry.part.partNumber}</span>{" "}
                          <span className="text-[#4f5663]">{entry.part.name}</span>
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${
                            entry.qtyDelta >= 0 ? "text-[#15803d]" : "text-[#b91c1c]"
                          }`}
                        >
                          {entry.qtyDelta >= 0 ? `+${entry.qtyDelta}` : entry.qtyDelta} {entry.part.uom}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#16191d]">
                          {entry.balanceAfter} {entry.part.uom}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
