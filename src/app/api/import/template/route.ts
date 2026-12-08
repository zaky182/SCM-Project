import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get("type") ?? "parts";
  const wb = XLSX.utils.book_new();
  let filename = "template-import-part.xlsx";

  if (type === "units") {
    filename = "template-import-unit-hm.xlsx";
    const rows = [
      {
        kode_unit: "EX-01",
        nama_unit: "Excavator PC200-8 #01",
        model: "Komatsu PC200-8",
        kategori: "Excavator",
        serial_number: "KMTPC200-88121",
        status: "READY",
        hm_saat_ini: 4250,
        km_saat_ini: 0,
        next_pm_hm: 4500,
        catatan: "Contoh baris (hapus atau ganti dengan data Anda)",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Master_Unit");
  } else {
    const rows = [
      {
        part_number: "600-211-1340",
        nama_part: "Oil Filter Engine PC200-8",
        kategori: "FAST_MOVING",
        satuan: "PCS",
        lokasi_bin: "A-01-01",
        stok_fisik: 10,
        min_stok: 2,
        max_stok: 20,
        rop: 4,
        interchange: "LF9009",
        merek_interchange: "Fleetguard",
        model_kompatibel: "Komatsu PC200-8",
        wajib_core_return: "TIDAK",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Katalog_Part");
  }

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
