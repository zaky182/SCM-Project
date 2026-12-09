"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";

interface VendorPoRow {
  id: string;
  poNumber: string;
  status: string;
  etaDate: string | null;
  createdAt: string;
  items: Array<{
    id: string;
    qtyOrdered: number;
    qtyReceived: number;
    part: { partNumber: string; name: string; uom: string };
  }>;
}

export default function VendorPortalPosPage() {
  const [vendorName, setVendorName] = useState("");
  const [pos, setPos] = useState<VendorPoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/vendor-portal/pos", { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Gagal memuat daftar PO.");
        setVendorName(json.vendorName || "");
        setPos(json.data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Terjadi kesalahan."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#d8d5cc] pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
          Purchase Order Saya
        </h1>
        <p className="mt-1 text-sm text-[#4f5663]">
          {vendorName ? `${vendorName} | ` : ""}Daftar PO resmi dari PT Harapan Mitra Lestari yang dapat langsung dicetak atau disimpan sebagai PDF.
        </p>
      </div>

      {loading && (
        <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
          Memuat daftar Purchase Order...
        </div>
      )}

      {!loading && error && (
        <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-5 text-sm text-[#7f1d1d]">
          {error}
        </div>
      )}

      {!loading && !error && pos.length === 0 && (
        <div className="rounded border border-[#d8d5cc] bg-white p-8 text-center text-sm text-[#4f5663]">
          Belum ada Purchase Order yang diterbitkan untuk perusahaan Anda.
        </div>
      )}

      {!loading && !error && pos.length > 0 && (
        <div className="overflow-x-auto rounded border border-[#d8d5cc] bg-white">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-[#d8d5cc] bg-[#f9f8f5] text-xs uppercase text-[#4f5663]">
              <tr>
                <th className="px-4 py-3 font-semibold">No. PO</th>
                <th className="px-4 py-3 font-semibold">Item &amp; Progres Terima</th>
                <th className="px-4 py-3 font-semibold">Target ETA</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Dokumen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebe9e2]">
              {pos.map((po) => (
                <tr key={po.id}>
                  <td className="px-4 py-3 font-mono font-bold text-[#16191d]">{po.poNumber}</td>
                  <td className="px-4 py-3">
                    {po.items.map((it) => (
                      <div key={it.id} className="text-xs">
                        <span className="font-mono font-semibold">{it.part.partNumber}</span> {it.part.name} ({it.qtyReceived}/{it.qtyOrdered} {it.part.uom})
                      </div>
                    ))}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {po.etaDate ? new Date(po.etaDate).toLocaleDateString("id-ID") : "-"}
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={po.status} /></td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/print/po/${po.id}`}
                      className="inline-flex min-h-9 items-center rounded bg-[#7a0000] px-3 text-xs font-semibold text-white hover:bg-[#5c0000]"
                    >
                      Unduh / Cetak PO
                    </Link>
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
