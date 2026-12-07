"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PrintDocumentFrame, CompanyProfileData } from "@/components/PrintDocumentFrame";

function fmtDate(val?: string | null) {
  if (!val) return "-";
  return new Date(val).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function PrintDocumentPage() {
  const params = useParams<{ type: string; id: string }>();
  const [payload, setPayload] = useState<{
    profile: CompanyProfileData;
    type: string;
    document: any;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.type || !params?.id) return;
    setLoading(true);
    fetch(`/api/print/${params.type}/${params.id}`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Gagal memuat dokumen cetak.");
        setPayload(json);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Terjadi kesalahan."))
      .finally(() => setLoading(false));
  }, [params?.type, params?.id]);

  if (loading) {
    return (
      <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
        Menyiapkan pratinjau dokumen cetak...
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-5 text-sm text-[#7f1d1d]">
        {error || "Dokumen tidak ditemukan."}
      </div>
    );
  }

  const { profile, type, document: doc } = payload;

  // 1. PURCHASE ORDER (PO)
  if (type === "po") {
    return (
      <PrintDocumentFrame
        profile={profile}
        docTitle="Purchase Order"
        docSubtitle="Dept. Supply Chain Management"
        docNumber={doc.poNumber}
        docDate={fmtDate(doc.createdAt)}
        statusLabel={doc.status}
        signatures={[
          { role: "Dibuat Oleh (Purchasing)", name: doc.createdBy },
          { role: "Disetujui Oleh (SCM Manager)" },
          { role: "Konfirmasi Vendor", name: doc.vendor?.name },
        ]}
      >
        <div className="grid grid-cols-2 gap-4 rounded border border-[#e5e7eb] p-3">
          <div>
            <div className="text-[10px] font-bold uppercase text-[#6b7280]">Kepada Vendor</div>
            <div className="mt-0.5 text-sm font-bold text-[#111827]">{doc.vendor?.name}</div>
            <div className="font-mono text-[11px] text-[#4b5563]">Kode: {doc.vendor?.code}</div>
            {doc.vendor?.contactPerson && <div>UP: {doc.vendor.contactPerson}</div>}
            {doc.vendor?.phone && <div>Telp: {doc.vendor.phone}</div>}
          </div>
          <div className="space-y-1 text-right">
            <div>
              <span className="text-[#6b7280]">Ref. PR:</span>{" "}
              <strong className="font-mono">{doc.pr?.prNumber ?? "-"}</strong>
            </div>
            <div>
              <span className="text-[#6b7280]">Ref. Work Order:</span>{" "}
              <strong className="font-mono">{doc.pr?.workOrder?.woNumber ?? "Stok Gudang"}</strong>
            </div>
            <div>
              <span className="text-[#6b7280]">Target ETA Tiba:</span>{" "}
              <strong className="font-mono text-[#7a0000]">{fmtDate(doc.etaDate)}</strong>
            </div>
          </div>
        </div>

        <table className="w-full border-collapse border border-[#d1d5db]">
          <thead>
            <tr className="bg-[#f9fafb] text-left">
              <th className="border border-[#d1d5db] px-2.5 py-2 w-10 text-center">No</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Part Number</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Deskripsi Spare Part</th>
              <th className="border border-[#d1d5db] px-2.5 py-2 text-right">Qty Pesan</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Satuan</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Keterangan / Harga</th>
            </tr>
          </thead>
          <tbody>
            {doc.items.map((it: any, idx: number) => (
              <tr key={it.id}>
                <td className="border border-[#d1d5db] px-2.5 py-2 text-center font-mono">{idx + 1}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2 font-mono font-semibold">{it.part.partNumber}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2">{it.part.name}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2 text-right font-mono font-bold">{it.qtyOrdered}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2 font-mono">{it.part.uom}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2">{it.priceNote || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {profile.poTerms && (
          <div className="rounded border border-[#e5e7eb] bg-[#f9fafb] p-3">
            <div className="mb-1 text-[10px] font-bold uppercase text-[#374151]">
              Syarat &amp; Ketentuan Pengiriman
            </div>
            <div className="whitespace-pre-line text-[11px] text-[#4b5563]">{profile.poTerms}</div>
          </div>
        )}
      </PrintDocumentFrame>
    );
  }

  // 2. PURCHASE REQUISITION (PR)
  if (type === "pr") {
    return (
      <PrintDocumentFrame
        profile={profile}
        docTitle="Purchase Requisition"
        docSubtitle="Permintaan Pembelian Spare Part"
        docNumber={doc.prNumber}
        docDate={fmtDate(doc.createdAt)}
        statusLabel={doc.status}
        signatures={[
          { role: "Dimohon Oleh", name: doc.requestedBy },
          { role: "Diperiksa Oleh (Purchasing / SCM)" },
          { role: "Disetujui Oleh (Manager)", name: doc.approvedBy },
        ]}
      >
        <div className="grid grid-cols-2 gap-4 rounded border border-[#e5e7eb] p-3">
          <div className="space-y-1">
            <div><span className="text-[#6b7280]">Sumber Kebutuhan:</span> <strong className="font-mono">{doc.sourceType}</strong></div>
            <div><span className="text-[#6b7280]">Pemohon:</span> <strong>{doc.requestedBy}</strong></div>
          </div>
          <div className="space-y-1 text-right">
            <div><span className="text-[#6b7280]">Ref. Work Order:</span> <strong className="font-mono">{doc.workOrder?.woNumber ?? "Stok Gudang"}</strong></div>
            <div><span className="text-[#6b7280]">Unit:</span> <strong className="font-mono">{doc.workOrder?.unit ? `${doc.workOrder.unit.code} (${doc.workOrder.unit.model})` : "-"}</strong></div>
          </div>
        </div>

        <table className="w-full border-collapse border border-[#d1d5db]">
          <thead>
            <tr className="bg-[#f9fafb] text-left">
              <th className="border border-[#d1d5db] px-2.5 py-2 w-10 text-center">No</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Part Number</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Deskripsi Spare Part</th>
              <th className="border border-[#d1d5db] px-2.5 py-2 text-right">Qty Diminta</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Satuan</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Catatan</th>
            </tr>
          </thead>
          <tbody>
            {doc.items.map((it: any, idx: number) => (
              <tr key={it.id}>
                <td className="border border-[#d1d5db] px-2.5 py-2 text-center font-mono">{idx + 1}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2 font-mono font-semibold">{it.part.partNumber}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2">{it.part.name}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2 text-right font-mono font-bold">{it.qtyRequested}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2 font-mono">{it.part.uom}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2">{it.notes || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {doc.rfqQuotes && doc.rfqQuotes.length > 0 && (
          <div>
            <div className="mb-1.5 text-[10px] font-bold uppercase text-[#374151]">
              Ringkasan Perbandingan Penawaran Vendor (RFQ)
            </div>
            <table className="w-full border-collapse border border-[#d1d5db]">
              <thead>
                <tr className="bg-[#f9fafb] text-left">
                  <th className="border border-[#d1d5db] px-2.5 py-1.5">Vendor</th>
                  <th className="border border-[#d1d5db] px-2.5 py-1.5">Lead Time</th>
                  <th className="border border-[#d1d5db] px-2.5 py-1.5">Info Harga</th>
                  <th className="border border-[#d1d5db] px-2.5 py-1.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {doc.rfqQuotes.map((q: any) => (
                  <tr key={q.id}>
                    <td className="border border-[#d1d5db] px-2.5 py-1.5 font-medium">{q.vendor.name}</td>
                    <td className="border border-[#d1d5db] px-2.5 py-1.5 font-mono">{q.leadTimeDays} hari</td>
                    <td className="border border-[#d1d5db] px-2.5 py-1.5">{q.quotedPrice || "-"}</td>
                    <td className="border border-[#d1d5db] px-2.5 py-1.5 font-mono font-semibold">
                      {q.isSelected ? "TERPILIH" : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PrintDocumentFrame>
    );
  }

  // 3. WORK ORDER (WO / JOB CARD)
  if (type === "wo") {
    const allMrItems = (doc.materialRequests ?? []).flatMap((mr: any) =>
      mr.items.map((it: any) => ({ ...it, mrNumber: mr.mrNumber }))
    );

    return (
      <PrintDocumentFrame
        profile={profile}
        docTitle="Work Order / Job Card"
        docSubtitle="Dept. Plant Maintenance"
        docNumber={doc.woNumber}
        docDate={fmtDate(doc.openedAt)}
        statusLabel={doc.status}
        isUrgent={doc.isEmergency}
        signatures={[
          { role: "Plant Planner", name: doc.openedBy },
          { role: "Mekanik Pelaksana", name: doc.assignedMechanic },
          { role: "Plant Supervisor (Verifikasi)", name: doc.postApprovedBy },
        ]}
      >
        <div className="grid grid-cols-2 gap-4 rounded border border-[#e5e7eb] p-3">
          <div className="space-y-1">
            <div><span className="text-[#6b7280]">Unit:</span> <strong className="font-mono">{doc.unit ? `${doc.unit.code} - ${doc.unit.name}` : "WORKSHOP CONSUMABLE"}</strong></div>
            <div><span className="text-[#6b7280]">Model / SN:</span> <strong>{doc.unit ? `${doc.unit.model} (${doc.unit.serialNumber ?? "-"})` : "-"}</strong></div>
            <div><span className="text-[#6b7280]">HM Saat Buka WO:</span> <strong className="font-mono">{doc.hmAtOpen ?? "-"} HM</strong></div>
          </div>
          <div className="space-y-1 text-right">
            <div><span className="text-[#6b7280]">Tipe / Prioritas:</span> <strong className="font-mono">{doc.type} / {doc.priority}</strong></div>
            <div><span className="text-[#6b7280]">Mekanik:</span> <strong>{doc.assignedMechanic || "-"}</strong></div>
            <div><span className="text-[#6b7280]">Mulai / Selesai:</span> <strong className="font-mono">{fmtDate(doc.startedAt)} / {fmtDate(doc.completedAt)}</strong></div>
          </div>
        </div>

        <div className="rounded border border-[#d1d5db] p-3">
          <div className="text-[10px] font-bold uppercase text-[#6b7280]">Scope Pekerjaan / Keluhan</div>
          <div className="mt-1 text-sm font-bold text-[#111827]">{doc.title}</div>
          {doc.description && <div className="mt-1 text-xs text-[#374151]">{doc.description}</div>}
        </div>

        <div>
          <div className="mb-1.5 text-[10px] font-bold uppercase text-[#374151]">
            Daftar Permintaan &amp; Pemakaian Spare Part (MR)
          </div>
          {allMrItems.length === 0 ? (
            <div className="rounded border border-[#e5e7eb] p-3 text-[#6b7280]">
              Belum ada permintaan spare part (MR) pada Work Order ini.
            </div>
          ) : (
            <table className="w-full border-collapse border border-[#d1d5db]">
              <thead>
                <tr className="bg-[#f9fafb] text-left">
                  <th className="border border-[#d1d5db] px-2 py-1.5">No. MR</th>
                  <th className="border border-[#d1d5db] px-2 py-1.5">Part Number</th>
                  <th className="border border-[#d1d5db] px-2 py-1.5">Nama Part</th>
                  <th className="border border-[#d1d5db] px-2 py-1.5 text-right">Minta</th>
                  <th className="border border-[#d1d5db] px-2 py-1.5 text-right">Keluar</th>
                  <th className="border border-[#d1d5db] px-2 py-1.5">Bin</th>
                </tr>
              </thead>
              <tbody>
                {allMrItems.map((it: any) => (
                  <tr key={it.id}>
                    <td className="border border-[#d1d5db] px-2 py-1.5 font-mono">{it.mrNumber}</td>
                    <td className="border border-[#d1d5db] px-2 py-1.5 font-mono font-semibold">{it.part.partNumber}</td>
                    <td className="border border-[#d1d5db] px-2 py-1.5">{it.part.name}</td>
                    <td className="border border-[#d1d5db] px-2 py-1.5 text-right font-mono">{it.qtyRequested} {it.part.uom}</td>
                    <td className="border border-[#d1d5db] px-2 py-1.5 text-right font-mono font-bold">{it.qtyIssued}</td>
                    <td className="border border-[#d1d5db] px-2 py-1.5 font-mono">{it.part.binLocation?.code ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded border border-[#d1d5db] p-3">
          <div className="text-[10px] font-bold uppercase text-[#6b7280]">
            Catatan Aktual Mekanik / Hasil Uji Coba (Isi di Lapangan)
          </div>
          <div className="mt-2 h-16 border-b border-dashed border-[#d1d5db]" />
        </div>
      </PrintDocumentFrame>
    );
  }

  // 4. GOODS ISSUE SLIP (GI)
  if (type === "gi") {
    return (
      <PrintDocumentFrame
        profile={profile}
        docTitle="Goods Issue Slip"
        docSubtitle="Bukti Pengeluaran Barang Gudang"
        docNumber={doc.giNumber}
        docDate={fmtDate(doc.issuedAt)}
        signatures={[
          { role: "Diserahkan Oleh (Gudang SCM)", name: doc.issuedBy },
          { role: "Diterima Oleh (Mekanik Plant)", name: doc.receivedBy },
        ]}
      >
        <div className="grid grid-cols-2 gap-4 rounded border border-[#e5e7eb] p-3">
          <div className="space-y-1">
            <div><span className="text-[#6b7280]">Work Order:</span> <strong className="font-mono">{doc.workOrder?.woNumber}</strong></div>
            <div><span className="text-[#6b7280]">Unit:</span> <strong className="font-mono">{doc.workOrder?.unit ? `${doc.workOrder.unit.code} (${doc.workOrder.unit.model})` : "WORKSHOP"}</strong></div>
          </div>
          <div className="space-y-1 text-right">
            <div><span className="text-[#6b7280]">Ref. MR:</span> <strong className="font-mono">{doc.mr?.mrNumber ?? "-"}</strong></div>
            <div><span className="text-[#6b7280]">Pekerjaan:</span> <strong>{doc.workOrder?.title}</strong></div>
          </div>
        </div>

        <table className="w-full border-collapse border border-[#d1d5db]">
          <thead>
            <tr className="bg-[#f9fafb] text-left">
              <th className="border border-[#d1d5db] px-2.5 py-2 w-10 text-center">No</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Part Number</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Deskripsi Spare Part</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Bin</th>
              <th className="border border-[#d1d5db] px-2.5 py-2 text-right">Qty Keluar</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Satuan</th>
            </tr>
          </thead>
          <tbody>
            {doc.items.map((it: any, idx: number) => (
              <tr key={it.id}>
                <td className="border border-[#d1d5db] px-2.5 py-2 text-center font-mono">{idx + 1}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2 font-mono font-semibold">{it.part.partNumber}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2">{it.part.name}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2 font-mono">{it.part.binLocation?.code ?? "-"}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2 text-right font-mono font-bold">{it.qtyIssued}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2 font-mono">{it.part.uom}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PrintDocumentFrame>
    );
  }

  // 5. GOODS RECEIPT NOTE (GRN)
  if (type === "gr") {
    return (
      <PrintDocumentFrame
        profile={profile}
        docTitle="Goods Receipt Note"
        docSubtitle="Bukti Penerimaan Barang Masuk"
        docNumber={doc.grNumber}
        docDate={fmtDate(doc.receivedAt)}
        signatures={[
          { role: "Pengirim / Kurir Vendor", name: doc.supplierName },
          { role: "Diterima & Diperiksa (Warehouse)", name: doc.receivedBy },
        ]}
      >
        <div className="grid grid-cols-2 gap-4 rounded border border-[#e5e7eb] p-3">
          <div className="space-y-1">
            <div><span className="text-[#6b7280]">Supplier / Vendor:</span> <strong>{doc.supplierName}</strong></div>
            <div><span className="text-[#6b7280]">Ref. PO / Surat Jalan:</span> <strong className="font-mono">{doc.po?.poNumber || doc.referenceNo || "-"}</strong></div>
          </div>
          <div className="space-y-1 text-right">
            <div><span className="text-[#6b7280]">Diterima Oleh:</span> <strong>{doc.receivedBy}</strong></div>
            <div><span className="text-[#6b7280]">Catatan:</span> <span>{doc.notes || "-"}</span></div>
          </div>
        </div>

        <table className="w-full border-collapse border border-[#d1d5db]">
          <thead>
            <tr className="bg-[#f9fafb] text-left">
              <th className="border border-[#d1d5db] px-2.5 py-2 w-10 text-center">No</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Part Number</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Deskripsi Spare Part</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Lokasi Bin</th>
              <th className="border border-[#d1d5db] px-2.5 py-2 text-right">Qty Diterima</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Satuan</th>
            </tr>
          </thead>
          <tbody>
            {doc.items.map((it: any, idx: number) => (
              <tr key={it.id}>
                <td className="border border-[#d1d5db] px-2.5 py-2 text-center font-mono">{idx + 1}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2 font-mono font-semibold">{it.part.partNumber}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2">{it.part.name}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2 font-mono">{it.part.binLocation?.code ?? "-"}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2 text-right font-mono font-bold">{it.qtyReceived}</td>
                <td className="border border-[#d1d5db] px-2.5 py-2 font-mono">{it.part.uom}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PrintDocumentFrame>
    );
  }

  // 6. MATERIAL RETURN SLIP
  if (type === "return") {
    return (
      <PrintDocumentFrame
        profile={profile}
        docTitle="Material Return Slip"
        docSubtitle="Bukti Pengembalian Part ke Gudang"
        docNumber={doc.returnNumber}
        docDate={fmtDate(doc.returnedAt)}
        signatures={[
          { role: "Dikembalikan Oleh (Plant)", name: doc.returnedBy },
          { role: "Diterima Oleh (Gudang SCM)", name: doc.receivedBy },
        ]}
      >
        <div className="rounded border border-[#e5e7eb] p-3 space-y-1">
          <div><span className="text-[#6b7280]">Work Order Asal:</span> <strong className="font-mono">{doc.workOrder?.woNumber}</strong> ({doc.workOrder?.unit?.code ?? "WORKSHOP"})</div>
          <div><span className="text-[#6b7280]">Alasan Retur:</span> <strong>{doc.reason}</strong></div>
        </div>
        <table className="w-full border-collapse border border-[#d1d5db]">
          <thead>
            <tr className="bg-[#f9fafb] text-left">
              <th className="border border-[#d1d5db] px-2.5 py-2">Part Number</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Deskripsi Spare Part</th>
              <th className="border border-[#d1d5db] px-2.5 py-2 text-right">Qty Retur</th>
              <th className="border border-[#d1d5db] px-2.5 py-2">Satuan</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-[#d1d5db] px-2.5 py-2 font-mono font-semibold">{doc.part.partNumber}</td>
              <td className="border border-[#d1d5db] px-2.5 py-2">{doc.part.name}</td>
              <td className="border border-[#d1d5db] px-2.5 py-2 text-right font-mono font-bold">{doc.qtyReturned}</td>
              <td className="border border-[#d1d5db] px-2.5 py-2 font-mono">{doc.part.uom}</td>
            </tr>
          </tbody>
        </table>
      </PrintDocumentFrame>
    );
  }

  // 7. CORE / SCRAP RETURN SLIP
  return (
    <PrintDocumentFrame
      profile={profile}
      docTitle="Core / Scrap Return Slip"
      docSubtitle="Serah Terima Barang Bekas / Core"
      docNumber={doc.docNumber}
      docDate={fmtDate(doc.returnedAt || doc.createdAt)}
      statusLabel={doc.status}
      signatures={[
        { role: "Diserahkan Oleh (Mekanik)", name: doc.returnedBy },
        { role: "Diterima Oleh (Warehouse SCM)", name: doc.receivedBy },
      ]}
    >
      <div className="rounded border border-[#e5e7eb] p-3 space-y-1">
        <div><span className="text-[#6b7280]">Work Order:</span> <strong className="font-mono">{doc.workOrder?.woNumber}</strong> ({doc.workOrder?.unit?.code ?? "WORKSHOP"})</div>
        <div><span className="text-[#6b7280]">Keterangan Kondisi:</span> <span>{doc.conditionNotes || "-"}</span></div>
      </div>
      <table className="w-full border-collapse border border-[#d1d5db]">
        <thead>
          <tr className="bg-[#f9fafb] text-left">
            <th className="border border-[#d1d5db] px-2.5 py-2">Part Number</th>
            <th className="border border-[#d1d5db] px-2.5 py-2">Deskripsi Part Bekas / Core</th>
            <th className="border border-[#d1d5db] px-2.5 py-2 text-right">Qty Wajib</th>
            <th className="border border-[#d1d5db] px-2.5 py-2 text-right">Qty Diterima</th>
            <th className="border border-[#d1d5db] px-2.5 py-2">Satuan</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-[#d1d5db] px-2.5 py-2 font-mono font-semibold">{doc.part.partNumber}</td>
            <td className="border border-[#d1d5db] px-2.5 py-2">{doc.part.name}</td>
            <td className="border border-[#d1d5db] px-2.5 py-2 text-right font-mono">{doc.qtyRequired}</td>
            <td className="border border-[#d1d5db] px-2.5 py-2 text-right font-mono font-bold">{doc.qtyReturned}</td>
            <td className="border border-[#d1d5db] px-2.5 py-2 font-mono">{doc.part.uom}</td>
          </tr>
        </tbody>
      </table>
    </PrintDocumentFrame>
  );
}
