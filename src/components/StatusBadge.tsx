import React from "react";

const STYLES: Record<string, string> = {
  READY: "bg-[#dcfce7] text-[#14532d] border-[#86efac]",
  BREAKDOWN: "bg-[#fee2e2] text-[#7f1d1d] border-[#fca5a5]",
  MAINTENANCE: "bg-[#fef3c7] text-[#78350f] border-[#fcd34d]",
  STANDBY: "bg-[#e5e7eb] text-[#374151] border-[#d1d5db]",

  DRAFT: "bg-[#e5e7eb] text-[#374151] border-[#d1d5db]",
  OPEN: "bg-[#dbeafe] text-[#1e3a8a] border-[#93c5fd]",
  WAITING_PART: "bg-[#fef3c7] text-[#78350f] border-[#fcd34d]",
  IN_PROGRESS: "bg-[#e0e7ff] text-[#312e81] border-[#a5b4fc]",
  COMPLETED: "bg-[#dcfce7] text-[#14532d] border-[#86efac]",
  CLOSED: "bg-[#f3f4f6] text-[#4b5563] border-[#d1d5db]",

  ISSUED: "bg-[#dcfce7] text-[#14532d] border-[#86efac]",
  PARTIALLY_ISSUED: "bg-[#dbeafe] text-[#1e3a8a] border-[#93c5fd]",
  INDENT: "bg-[#fee2e2] text-[#7f1d1d] border-[#fca5a5]",
  CANCELLED: "bg-[#f3f4f6] text-[#4b5563] border-[#d1d5db]",

  GR: "bg-[#dcfce7] text-[#14532d] border-[#86efac]",
  GI: "bg-[#fee2e2] text-[#7f1d1d] border-[#fca5a5]",
  RETURN: "bg-[#dbeafe] text-[#1e3a8a] border-[#93c5fd]",
  ADJUSTMENT: "bg-[#fef3c7] text-[#78350f] border-[#fcd34d]",

  EMERGENCY: "bg-[#b91c1c] text-white border-[#991b1b]",
  PENDING: "bg-[#fef3c7] text-[#78350f] border-[#fcd34d]",
  APPROVED: "bg-[#dcfce7] text-[#14532d] border-[#86efac]",

  SAFE: "bg-[#dcfce7] text-[#14532d] border-[#86efac]",
  ATTENTION: "bg-[#fef3c7] text-[#78350f] border-[#fcd34d]",
  UNSAFE: "bg-[#fee2e2] text-[#7f1d1d] border-[#fca5a5]",

  P1_CRITICAL: "bg-[#b91c1c] text-white border-[#991b1b]",
  P2_HIGH: "bg-[#fef3c7] text-[#78350f] border-[#fcd34d]",
  P3_NORMAL: "bg-[#e5e7eb] text-[#374151] border-[#d1d5db]",
  CONVERTED: "bg-[#dbeafe] text-[#1e3a8a] border-[#93c5fd]",

  SUBMITTED: "bg-[#dbeafe] text-[#1e3a8a] border-[#93c5fd]",
  RFQ_OPEN: "bg-[#fef3c7] text-[#78350f] border-[#fcd34d]",
  ORDERED: "bg-[#e0e7ff] text-[#312e81] border-[#a5b4fc]",
  REJECTED: "bg-[#fee2e2] text-[#7f1d1d] border-[#fca5a5]",
  PARTIALLY_RECEIVED: "bg-[#fef3c7] text-[#78350f] border-[#fcd34d]",
  RECEIVED: "bg-[#dcfce7] text-[#14532d] border-[#86efac]",

  INSTALLED: "bg-[#dcfce7] text-[#14532d] border-[#86efac]",
  IN_WORKSHOP: "bg-[#fef3c7] text-[#78350f] border-[#fcd34d]",
  REBUILDING: "bg-[#dbeafe] text-[#1e3a8a] border-[#93c5fd]",
  SPARE_READY: "bg-[#e0e7ff] text-[#312e81] border-[#a5b4fc]",
  SCRAPPED: "bg-[#f3f4f6] text-[#4b5563] border-[#d1d5db]",

  MOUNTED: "bg-[#dcfce7] text-[#14532d] border-[#86efac]",
  SPARE: "bg-[#dbeafe] text-[#1e3a8a] border-[#93c5fd]",
  RETREAD: "bg-[#fef3c7] text-[#78350f] border-[#fcd34d]",
  SCRAP: "bg-[#fee2e2] text-[#7f1d1d] border-[#fca5a5]",

  RECEIVED_AT_WAREHOUSE: "bg-[#dcfce7] text-[#14532d] border-[#86efac]",
  SENT_TO_REBUILD: "bg-[#dbeafe] text-[#1e3a8a] border-[#93c5fd]",
};

const LABELS: Record<string, string> = {
  READY: "READY",
  BREAKDOWN: "BREAKDOWN",
  MAINTENANCE: "MAINTENANCE",
  STANDBY: "STANDBY",
  DRAFT: "DRAFT",
  OPEN: "OPEN",
  WAITING_PART: "WAITING PART",
  IN_PROGRESS: "IN PROGRESS",
  COMPLETED: "COMPLETED",
  CLOSED: "CLOSED",
  ISSUED: "ISSUED",
  PARTIALLY_ISSUED: "PARTIAL",
  INDENT: "INDENT",
  CANCELLED: "CANCELLED",
  GR: "MASUK (GR)",
  GI: "KELUAR (GI)",
  RETURN: "RETUR",
  ADJUSTMENT: "ADJ",
  EMERGENCY: "EMERGENCY",
  PENDING: "PERLU POST-APPROVAL",
  APPROVED: "APPROVED",
  SAFE: "AMAN OPERASI",
  ATTENTION: "PERLU PERHATIAN",
  UNSAFE: "TIDAK AMAN (STOP)",
  P1_CRITICAL: "P1 KRITIS",
  P2_HIGH: "P2 TINGGI",
  P3_NORMAL: "P3 NORMAL",
  CONVERTED: "SUDAH JADI WO",
  SUBMITTED: "DIAJUKAN",
  RFQ_OPEN: "RFQ / PENAWARAN",
  ORDERED: "SUDAH PO",
  REJECTED: "DITOLAK",
  PARTIALLY_RECEIVED: "TERIMA PARSIAL",
  RECEIVED: "DITERIMA PENUH",
  INSTALLED: "TERPASANG",
  IN_WORKSHOP: "DI WORKSHOP",
  REBUILDING: "REBUILD",
  SPARE_READY: "SPARE READY",
  SCRAPPED: "SCRAP",
  MOUNTED: "TERPASANG",
  SPARE: "SPARE",
  RETREAD: "VULKANISIR",
  SCRAP: "SCRAP",
  RECEIVED_AT_WAREHOUSE: "DITERIMA GUDANG",
  SENT_TO_REBUILD: "KIRIM REBUILD",
};

export function StatusBadge({ status }: { status: string }) {
  const style = STYLES[status] ?? "bg-[#f3f4f6] text-[#374151] border-[#d1d5db]";
  const label = LABELS[status] ?? status.replaceAll("_", " ");
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-semibold tracking-tight ${style}`}
    >
      {label}
    </span>
  );
}
