"use client";

import React, { useCallback, useEffect, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";

interface LedgerRow {
  id: string;
  movementType: string;
  qtyDelta: number;
  balanceAfter: number;
  refType: string;
  refNumber: string;
  actorName: string;
  notes: string | null;
  createdAt: string;
  part: { partNumber: string; name: string; uom: string };
  workOrder: { woNumber: string; unit: { code: string } | null } | null;
}

export default function StockLedgerPage() {
  const [entries, setEntries] = useState<LedgerRow[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/stock-ledger${query ? `?q=${encodeURIComponent(query)}` : ""}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat Kartu Stok.");
      setEntries(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#d8d5cc] pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
          Kartu Stok (Immutable Stock Ledger)
        </h1>
        <p className="mt-1 text-sm text-[#4f5663]">
          Jejak audit lengkap setiap mutasi barang masuk (GR), keluar ke WO (GI), retur, dan penyesuaian.
        </p>
      </div>

      <div>
        <label htmlFor="ledger-search" className="sr-only">Cari nomor dokumen atau part</label>
        <input
          id="ledger-search"
          type="search"
          placeholder="Cari nomor dokumen (GR/GI/RT), Part Number, atau nama part..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm"
        />
      </div>

      {loading && (
        <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
          Memuat riwayat Kartu Stok...
        </div>
      )}

      {!loading && error && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-5 text-[#7f1d1d]">
          <p className="text-sm font-semibold">{error}</p>
          <button type="button" onClick={loadLedger} className="mt-3 min-h-11 rounded bg-[#7f1d1d] px-4 text-sm font-semibold text-white">Coba Lagi</button>
        </div>
      )}

      {!loading && !error && entries.length === 0 && (
        <div className="rounded border border-[#d8d5cc] bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#16191d]">Belum ada riwayat mutasi stok</p>
          <p className="mt-1 text-sm text-[#4f5663]">
            Mutasi akan otomatis tercatat setiap kali ada Goods Receipt, Goods Issue, atau Material Return.
          </p>
        </div>
      )}

      {!loading && !error && entries.length > 0 && (
        <div className="overflow-x-auto rounded border border-[#d8d5cc] bg-white">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-[#d8d5cc] bg-[#f9f8f5] text-xs uppercase text-[#4f5663]">
              <tr>
                <th className="px-4 py-3 font-semibold">Waktu</th>
                <th className="px-4 py-3 font-semibold">Dokumen</th>
                <th className="px-4 py-3 font-semibold">Tipe</th>
                <th className="px-4 py-3 font-semibold">Spare Part</th>
                <th className="px-4 py-3 font-semibold">WO / Unit</th>
                <th className="px-4 py-3 text-right font-semibold">Mutasi</th>
                <th className="px-4 py-3 text-right font-semibold">Saldo</th>
                <th className="px-4 py-3 font-semibold">Petugas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebe9e2]">
              {entries.map((row) => (
                <tr key={row.id} className="hover:bg-[#faf9f6]">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[#4f5663]">
                    {new Date(row.createdAt).toLocaleString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-[#16191d]">
                    {row.refNumber}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={row.movementType} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-mono font-semibold text-[#16191d]">{row.part.partNumber}</div>
                    <div className="text-xs text-[#4f5663]">{row.part.name}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#4f5663]">
                    {row.workOrder
                      ? `${row.workOrder.woNumber}${row.workOrder.unit ? ` (${row.workOrder.unit.code})` : ""}`
                      : "-"}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono font-bold tabular-nums ${
                      row.qtyDelta >= 0 ? "text-[#15803d]" : "text-[#b91c1c]"
                    }`}
                  >
                    {row.qtyDelta >= 0 ? `+${row.qtyDelta}` : row.qtyDelta} {row.part.uom}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#16191d]">
                    {row.balanceAfter} {row.part.uom}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#4f5663]">
                    <div>{row.actorName}</div>
                    {row.notes && <div className="text-[11px]">{row.notes}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
