"use client";

import React, { useCallback, useEffect, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";

interface KpiResponse {
  periodDays: number;
  plant: {
    unitCount: number;
    avgPa: number | null;
    avgMa: number | null;
    mttrHours: number | null;
    mtbfHours: number | null;
    totalBreakdownCount: number;
    unitPareto: Array<{
      unitId: string;
      code: string;
      name: string;
      model: string;
      status: string;
      breakdownCount: number;
      pmCount: number;
      waitingPartCount: number;
      breakdownHours: number;
      pmHours: number;
      totalDowntimeHours: number;
      pa: number;
      ma: number;
    }>;
  };
  scm: {
    totalMrItems: number;
    fillRatePct: number | null;
    avgLeadTimeDays: number | null;
    totalPos: number;
    deliveredPos: number;
    deadStockCount: number;
    slowAgingCount: number;
    pendingCoreCount: number;
    vendorPerformance: Array<{
      vendorName: string;
      poCount: number;
      deliveredCount: number;
      avgLeadTimeDays: number | null;
    }>;
    stockAging: Array<{
      id: string;
      partNumber: string;
      name: string;
      uom: string;
      binCode: string;
      qtyOnHand: number;
      lastGiAt: string | null;
      daysIdle: number;
      agingBucket: string;
    }>;
  };
}

export default function KpiDashboardPage() {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<KpiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadKpi = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/kpi?days=${days}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat data KPI.");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    loadKpi();
  }, [loadKpi]);

  const maxDowntime =
    data && data.plant.unitPareto.length > 0
      ? Math.max(1, ...data.plant.unitPareto.map((u) => u.totalDowntimeHours))
      : 1;

  return (
    <div className="space-y-6">
      {/* Header + Period Filter */}
      <div className="flex flex-col gap-3 border-b border-[#d8d5cc] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
            Dashboard KPI Plant & SCM
          </h1>
          <p className="mt-1 text-sm text-[#4f5663]">
            Evaluasi ketersediaan armada (PA/MA/MTBF/MTTR), efektivitas pasokan spare part (Fill Rate & Lead Time), dan ekspor laporan Excel (CSV).
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih rentang periode KPI">
          {[7, 30, 90, 365].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`min-h-10 rounded border px-3 font-mono text-xs font-semibold ${
                days === d
                  ? "border-[#1c2229] bg-[#1c2229] text-white"
                  : "border-[#d8d5cc] bg-white text-[#4f5663] hover:bg-[#ebe9e2]"
              }`}
            >
              {d} Hari
            </button>
          ))}
        </div>
      </div>

      {/* Bar Ekspor Laporan CSV (Excel-Ready) */}
      <section className="rounded border border-[#d8d5cc] bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#16191d]">Ekspor Laporan Operasional (CSV / Excel)</h2>
            <p className="text-xs text-[#4f5663]">
              Unduh data real-time dari PostgreSQL dalam format UTF-8 CSV yang langsung rapi dibuka di Microsoft Excel.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="/api/export?type=units" className="inline-flex min-h-10 items-center rounded border border-[#1c2229] px-3 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]">
              Unduh Master Unit
            </a>
            <a href="/api/export?type=work_orders" className="inline-flex min-h-10 items-center rounded border border-[#1c2229] px-3 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]">
              Unduh Work Order
            </a>
            <a href="/api/export?type=parts" className="inline-flex min-h-10 items-center rounded border border-[#1c2229] px-3 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]">
              Unduh Stok Part
            </a>
            <a href="/api/export?type=ledger" className="inline-flex min-h-10 items-center rounded bg-[#d97706] px-3 text-xs font-semibold text-white hover:bg-[#b45309]">
              Unduh Kartu Stok
            </a>
          </div>
        </div>
      </section>

      {loading && (
        <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
          Menghitung metrik PA, MA, MTBF, MTTR, Fill Rate, dan Stock Aging untuk {days} hari terakhir...
        </div>
      )}

      {!loading && error && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-5 text-[#7f1d1d]">
          <p className="text-sm font-semibold">{error}</p>
          <button type="button" onClick={loadKpi} className="mt-3 min-h-11 rounded bg-[#7f1d1d] px-4 text-sm font-semibold text-white">Coba Lagi</button>
        </div>
      )}

      {!loading && !error && data && (
        <>
          {/* SECTION 1: DEPT. PLANT KPI */}
          <section className="space-y-4">
            <h2 className="text-base font-bold text-[#16191d]">
              1. Kinerja Keandalan Armada (Dept. Plant, {data.periodDays} Hari Terakhir)
            </h2>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded border border-[#d8d5cc] bg-white p-4">
                <div className="text-xs font-medium text-[#4f5663]">Physical Availability (PA)</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#16191d]">
                  {data.plant.avgPa !== null ? `${data.plant.avgPa}%` : "-"}
                </div>
                <div className="mt-1 text-xs text-[#4f5663]">Rata-rata {data.plant.unitCount} unit</div>
              </div>
              <div className="rounded border border-[#d8d5cc] bg-white p-4">
                <div className="text-xs font-medium text-[#4f5663]">Mechanical Availability (MA)</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#15803d]">
                  {data.plant.avgMa !== null ? `${data.plant.avgMa}%` : "-"}
                </div>
                <div className="mt-1 text-xs text-[#4f5663]">Hanya memperhitungkan breakdown</div>
              </div>
              <div className="rounded border border-[#d8d5cc] bg-white p-4">
                <div className="text-xs font-medium text-[#4f5663]">MTTR (Mean Time To Repair)</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#16191d]">
                  {data.plant.mttrHours !== null ? `${data.plant.mttrHours} Jam` : "-"}
                </div>
                <div className="mt-1 text-xs text-[#4f5663]">{data.plant.totalBreakdownCount} kejadian breakdown</div>
              </div>
              <div className="rounded border border-[#d8d5cc] bg-white p-4">
                <div className="text-xs font-medium text-[#4f5663]">MTBF (Antar Breakdown)</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#16191d]">
                  {data.plant.mtbfHours !== null ? `${data.plant.mtbfHours} Jam` : "-"}
                </div>
                <div className="mt-1 text-xs text-[#4f5663]">Semakin tinggi semakin andal</div>
              </div>
            </div>

            {/* Pareto Downtime per Unit */}
            <div className="overflow-x-auto rounded border border-[#d8d5cc] bg-white">
              <div className="border-b border-[#ebe9e2] px-4 py-3">
                <h3 className="text-sm font-bold text-[#16191d]">
                  Unit mana yang menyumbang downtime terbesar dalam {data.periodDays} hari terakhir?
                </h3>
              </div>
              {data.plant.unitPareto.length === 0 ? (
                <div className="p-6 text-sm text-[#4f5663]">Belum ada unit terdaftar untuk dihitung PA/MA.</div>
              ) : (
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-[#d8d5cc] bg-[#f9f8f5] text-xs uppercase text-[#4f5663]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Unit</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">PA</th>
                      <th className="px-4 py-3 text-right font-semibold">MA</th>
                      <th className="px-4 py-3 text-right font-semibold">Breakdown / PM</th>
                      <th className="px-4 py-3 font-semibold">Total Downtime (Jam)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebe9e2]">
                    {data.plant.unitPareto.map((u) => {
                      const barPct = Math.round((u.totalDowntimeHours / maxDowntime) * 100);
                      return (
                        <tr key={u.unitId}>
                          <td className="px-4 py-3">
                            <div className="font-mono font-bold text-[#16191d]">{u.code}</div>
                            <div className="text-xs text-[#4f5663]">{u.model}</div>
                          </td>
                          <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{u.pa}%</td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{u.ma}%</td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                            {u.breakdownCount} BD / {u.pmCount} PM
                            {u.waitingPartCount > 0 && (
                              <span className="ml-1 font-bold text-[#b45309]">({u.waitingPartCount} Wait Part)</span>
                            )}
                          </td>
                          <td className="min-w-[180px] px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="h-2.5 flex-1 rounded bg-[#ebe9e2]">
                                <div
                                  className={`h-2.5 rounded ${u.breakdownHours > 0 ? "bg-[#b91c1c]" : "bg-[#d97706]"}`}
                                  style={{ width: `${u.totalDowntimeHours > 0 ? Math.max(4, barPct) : 0}%` }}
                                />
                              </div>
                              <span className="w-16 text-right font-mono text-xs font-semibold tabular-nums">
                                {u.totalDowntimeHours} j
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </section>

          {/* SECTION 2: DEPT. SCM KPI */}
          <section className="space-y-4">
            <h2 className="text-base font-bold text-[#16191d]">
              2. Kinerja Penyediaan Spare Part (Dept. SCM, {data.periodDays} Hari Terakhir)
            </h2>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded border border-[#d8d5cc] bg-white p-4">
                <div className="text-xs font-medium text-[#4f5663]">Part Fill Rate (Service Level)</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#15803d]">
                  {data.scm.fillRatePct !== null ? `${data.scm.fillRatePct}%` : "-"}
                </div>
                <div className="mt-1 text-xs text-[#4f5663]">Dari {data.scm.totalMrItems} item MR</div>
              </div>
              <div className="rounded border border-[#d8d5cc] bg-white p-4">
                <div className="text-xs font-medium text-[#4f5663]">Lead Time PO ke GR</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#16191d]">
                  {data.scm.avgLeadTimeDays !== null ? `${data.scm.avgLeadTimeDays} Hari` : "-"}
                </div>
                <div className="mt-1 text-xs text-[#4f5663]">
                  {data.scm.deliveredPos}/{data.scm.totalPos} PO sudah diterima
                </div>
              </div>
              <div className="rounded border border-[#d8d5cc] bg-white p-4">
                <div className="text-xs font-medium text-[#4f5663]">Slow Aging / Dead Stock</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#b45309]">
                  {data.scm.slowAgingCount} / {data.scm.deadStockCount}
                </div>
                <div className="mt-1 text-xs text-[#4f5663]">Diam 90-180h / &gt;180h</div>
              </div>
              <div className="rounded border border-[#d8d5cc] bg-white p-4">
                <div className="text-xs font-medium text-[#4f5663]">Pending Core Return</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#b91c1c]">
                  {data.scm.pendingCoreCount}
                </div>
                <div className="mt-1 text-xs text-[#4f5663]">Menunggu serah terima ke gudang</div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Kinerja Lead Time Vendor */}
              <div className="rounded border border-[#d8d5cc] bg-white lg:col-span-5">
                <div className="border-b border-[#ebe9e2] px-4 py-3">
                  <h3 className="text-sm font-bold text-[#16191d]">Rata-rata Lead Time Pengiriman Vendor</h3>
                </div>
                {data.scm.vendorPerformance.length === 0 ? (
                  <div className="p-5 text-sm text-[#4f5663]">Belum ada PO pada periode ini.</div>
                ) : (
                  <div className="divide-y divide-[#ebe9e2]">
                    {data.scm.vendorPerformance.map((v) => (
                      <div key={v.vendorName} className="flex items-center justify-between gap-2 px-4 py-3 text-xs">
                        <div>
                          <div className="font-semibold text-[#16191d]">{v.vendorName}</div>
                          <div className="text-[#4f5663]">
                            {v.deliveredCount}/{v.poCount} PO diterima
                          </div>
                        </div>
                        <div className="font-mono font-bold text-[#16191d]">
                          {v.avgLeadTimeDays !== null ? `${v.avgLeadTimeDays} hari` : "Dalam proses"}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Monitoring Stock Aging */}
              <div className="rounded border border-[#d8d5cc] bg-white lg:col-span-7">
                <div className="border-b border-[#ebe9e2] px-4 py-3">
                  <h3 className="text-sm font-bold text-[#16191d]">
                    Part dengan Durasi Diam Terlama di Gudang (Stock Aging)
                  </h3>
                </div>
                {data.scm.stockAging.length === 0 ? (
                  <div className="p-5 text-sm text-[#4f5663]">Belum ada part dengan saldo stok &gt; 0.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#ebe9e2] bg-[#f9f8f5] text-[#4f5663]">
                        <tr>
                          <th className="px-4 py-2.5 font-semibold">Part Number</th>
                          <th className="px-4 py-2.5 font-semibold">Bin</th>
                          <th className="px-4 py-2.5 text-right font-semibold">Stok</th>
                          <th className="px-4 py-2.5 text-right font-semibold">Diam (Hari)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ebe9e2]">
                        {data.scm.stockAging.slice(0, 10).map((s) => (
                          <tr key={s.id}>
                            <td className="px-4 py-2.5">
                              <div className="font-mono font-semibold text-[#16191d]">{s.partNumber}</div>
                              <div className="text-[#4f5663]">{s.name}</div>
                            </td>
                            <td className="px-4 py-2.5 font-mono">{s.binCode}</td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                              {s.qtyOnHand} {s.uom}
                            </td>
                            <td className={`px-4 py-2.5 text-right font-mono font-bold tabular-nums ${s.daysIdle >= 180 ? "text-[#b91c1c]" : s.daysIdle >= 90 ? "text-[#b45309]" : "text-[#16191d]"}`}>
                              {s.daysIdle} hari
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
