import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

type RawRow = Record<string, unknown>;

function pickCell(row: RawRow, keys: string[]): string {
  const map = new Map<string, unknown>();
  for (const [k, v] of Object.entries(row)) {
    map.set(k.trim().toLowerCase().replaceAll(" ", "_"), v);
  }
  for (const key of keys) {
    const val = map.get(key);
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      return String(val).trim();
    }
  }
  return "";
}

function parseStatus(raw: string): "READY" | "BREAKDOWN" | "MAINTENANCE" | "STANDBY" {
  const up = raw.toUpperCase();
  if (up === "BREAKDOWN" || up === "MAINTENANCE" || up === "STANDBY") return up;
  return "READY";
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const actorName = String(formData.get("actorName") || "Import Excel").trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File Excel tidak ditemukan." }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(Buffer.from(arrayBuffer), { type: "buffer" });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return NextResponse.json({ error: "File Excel tidak memiliki sheet." }, { status: 400 });
    }

    const rows = XLSX.utils.sheet_to_json<RawRow>(workbook.Sheets[firstSheetName], {
      defval: "",
    });

    if (rows.length === 0) {
      return NextResponse.json({ error: "Sheet Excel kosong." }, { status: 400 });
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      const row = rows[i];

      const code = pickCell(row, ["kode_unit", "code", "unit_code", "kode"]).toUpperCase();
      const name = pickCell(row, ["nama_unit", "name", "nama"]);
      const model = pickCell(row, ["model", "tipe_model"]);
      const category = pickCell(row, ["kategori", "category", "jenis"]) || "Alat Berat";
      const serialNumber = pickCell(row, ["serial_number", "sn", "no_rangka"]) || null;
      const statusRaw = pickCell(row, ["status"]);
      const hmRaw = pickCell(row, ["hm_saat_ini", "current_hm", "hm"]);
      const kmRaw = pickCell(row, ["km_saat_ini", "current_km", "km"]);
      const nextPmRaw = pickCell(row, ["next_pm_hm", "next_pm", "target_pm"]);
      const notes = pickCell(row, ["catatan", "notes"]) || null;

      if (!code) {
        skipped++;
        errors.push(`Baris ${rowNum}: kolom kode_unit kosong.`);
        continue;
      }

      const hmVal = hmRaw !== "" ? Number(hmRaw) : null;
      const kmVal = kmRaw !== "" ? Number(kmRaw) : null;
      const nextPmVal = nextPmRaw !== "" ? Number(nextPmRaw) : null;

      if (hmVal !== null && (Number.isNaN(hmVal) || hmVal < 0)) {
        skipped++;
        errors.push(`Baris ${rowNum} (${code}): nilai HM tidak valid (${hmRaw}).`);
        continue;
      }

      try {
        const existing = await prisma.unit.findUnique({ where: { code } });

        if (!existing) {
          if (!name || !model) {
            skipped++;
            errors.push(`Baris ${rowNum} (${code}): unit baru wajib memiliki nama_unit dan model.`);
            continue;
          }
          await prisma.unit.create({
            data: {
              code,
              name,
              model,
              category,
              serialNumber,
              status: parseStatus(statusRaw),
              currentHm: hmVal ?? 0,
              currentKm: kmVal !== null && !Number.isNaN(kmVal) ? kmVal : 0,
              nextPmHm: nextPmVal !== null && !Number.isNaN(nextPmVal) ? nextPmVal : null,
              notes,
            },
          });
          created++;
        } else {
          await prisma.$transaction(async (tx) => {
            await tx.unit.update({
              where: { id: existing.id },
              data: {
                ...(name ? { name } : {}),
                ...(model ? { model } : {}),
                ...(category ? { category } : {}),
                ...(serialNumber !== null ? { serialNumber } : {}),
                ...(statusRaw ? { status: parseStatus(statusRaw) } : {}),
                ...(hmVal !== null ? { currentHm: hmVal } : {}),
                ...(kmVal !== null && !Number.isNaN(kmVal) ? { currentKm: kmVal } : {}),
                ...(nextPmVal !== null && !Number.isNaN(nextPmVal) ? { nextPmHm: nextPmVal } : {}),
                ...(notes !== null ? { notes } : {}),
              },
            });

            if (hmVal !== null && hmVal !== existing.currentHm) {
              await tx.hmLog.create({
                data: {
                  unitId: existing.id,
                  hmValue: hmVal,
                  kmValue: kmVal !== null && !Number.isNaN(kmVal) ? kmVal : null,
                  recordedBy: actorName,
                  notes: "Pembaruan HM via Import Excel",
                },
              });
            }
          });
          updated++;
        }
      } catch (err) {
        skipped++;
        errors.push(
          `Baris ${rowNum} (${code}): ${err instanceof Error ? err.message : "Gagal disimpan."}`
        );
      }
    }

    return NextResponse.json({
      data: { created, updated, skipped, errors },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
