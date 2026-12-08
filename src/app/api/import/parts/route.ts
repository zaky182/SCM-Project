import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
import { generateDocNumber } from "@/lib/doc-number";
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

function parseCategory(
  raw: string
): "FAST_MOVING" | "SLOW_MOVING" | "CONSUMABLE" | "MAJOR_COMPONENT" | "TYRE" | "LUBRICANT" {
  const up = raw.toUpperCase().replaceAll(" ", "_");
  if (
    up === "FAST_MOVING" ||
    up === "SLOW_MOVING" ||
    up === "CONSUMABLE" ||
    up === "MAJOR_COMPONENT" ||
    up === "TYRE" ||
    up === "LUBRICANT"
  ) {
    return up;
  }
  return "FAST_MOVING";
}

async function ensureBin(binCode: string): Promise<string> {
  const code = binCode.toUpperCase();
  const existing = await prisma.binLocation.findUnique({ where: { code } });
  if (existing) return existing.id;

  const parts = code.split("-");
  const created = await prisma.binLocation.create({
    data: {
      code,
      zone: parts[0] || "A",
      rack: parts[1] || "01",
      shelf: parts[2] || "01",
      description: "Dibuat otomatis dari Import Excel",
    },
  });
  return created.id;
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

      const partNumber = pickCell(row, ["part_number", "partnumber", "pn", "kode_part"]).toUpperCase();
      const name = pickCell(row, ["nama_part", "name", "nama", "deskripsi"]);
      const categoryRaw = pickCell(row, ["kategori", "category"]);
      const uom = (pickCell(row, ["satuan", "uom"]) || "PCS").toUpperCase();
      const binCode = pickCell(row, ["lokasi_bin", "bin", "bin_code", "rak"]);
      const stockRaw = pickCell(row, ["stok_fisik", "stok_awal", "on_hand", "qty", "stok"]);
      const minRaw = pickCell(row, ["min_stok", "min_stock", "min"]);
      const maxRaw = pickCell(row, ["max_stok", "max_stock", "max"]);
      const ropRaw = pickCell(row, ["rop", "reorder_point"]);
      const interchangePn = pickCell(row, ["interchange", "part_interchange", "alt_part_number"]).toUpperCase();
      const interchangeBrand = pickCell(row, ["merek_interchange", "interchange_brand", "brand"]) || null;
      const compatibleModels = pickCell(row, ["model_kompatibel", "compatible_models", "model"]) || null;
      const coreRaw = pickCell(row, ["wajib_core_return", "core_return", "requires_core_return"]).toUpperCase();

      if (!partNumber) {
        skipped++;
        errors.push(`Baris ${rowNum}: kolom part_number kosong.`);
        continue;
      }

      const stockVal = stockRaw !== "" ? Math.trunc(Number(stockRaw)) : null;
      if (stockVal !== null && (Number.isNaN(stockVal) || stockVal < 0)) {
        skipped++;
        errors.push(`Baris ${rowNum} (${partNumber}): nilai stok_fisik tidak valid (${stockRaw}).`);
        continue;
      }

      const minStock = minRaw !== "" && !Number.isNaN(Number(minRaw)) ? Math.max(0, Math.trunc(Number(minRaw))) : undefined;
      const maxStock = maxRaw !== "" && !Number.isNaN(Number(maxRaw)) ? Math.max(0, Math.trunc(Number(maxRaw))) : undefined;
      const reorderPoint = ropRaw !== "" && !Number.isNaN(Number(ropRaw)) ? Math.max(0, Math.trunc(Number(ropRaw))) : undefined;
      const requiresCoreReturn =
        coreRaw !== "" ? coreRaw === "YA" || coreRaw === "TRUE" || coreRaw === "1" || coreRaw === "YES" : undefined;

      try {
        const binLocationId = binCode ? await ensureBin(binCode) : undefined;
        const existing = await prisma.part.findUnique({
          where: { partNumber },
          include: { stock: true },
        });

        if (!existing) {
          if (!name) {
            skipped++;
            errors.push(`Baris ${rowNum} (${partNumber}): part baru wajib memiliki nama_part.`);
            continue;
          }

          await prisma.$transaction(async (tx) => {
            const initQty = stockVal ?? 0;
            const newPart = await tx.part.create({
              data: {
                partNumber,
                name,
                category: parseCategory(categoryRaw),
                uom,
                compatibleModels,
                minStock: minStock ?? 0,
                maxStock: maxStock ?? 0,
                reorderPoint: reorderPoint ?? 0,
                requiresCoreReturn: requiresCoreReturn ?? false,
                binLocationId: binLocationId ?? null,
                stock: {
                  create: { qtyOnHand: initQty, qtyReserved: 0 },
                },
                ...(interchangePn
                  ? {
                      interchanges: {
                        create: { altPartNumber: interchangePn, brand: interchangeBrand },
                      },
                    }
                  : {}),
              },
            });

            if (initQty > 0) {
              await tx.stockLedger.create({
                data: {
                  partId: newPart.id,
                  movementType: "ADJUSTMENT",
                  qtyDelta: initQty,
                  balanceAfter: initQty,
                  refType: "EXCEL_IMPORT",
                  refNumber: generateDocNumber("ADJ"),
                  actorName,
                  notes: "Stok awal dari Import Excel",
                },
              });
            }
          });
          created++;
        } else {
          await prisma.$transaction(async (tx) => {
            await tx.part.update({
              where: { id: existing.id },
              data: {
                ...(name ? { name } : {}),
                ...(categoryRaw ? { category: parseCategory(categoryRaw) } : {}),
                ...(uom ? { uom } : {}),
                ...(compatibleModels !== null ? { compatibleModels } : {}),
                ...(minStock !== undefined ? { minStock } : {}),
                ...(maxStock !== undefined ? { maxStock } : {}),
                ...(reorderPoint !== undefined ? { reorderPoint } : {}),
                ...(requiresCoreReturn !== undefined ? { requiresCoreReturn } : {}),
                ...(binLocationId !== undefined ? { binLocationId } : {}),
              },
            });

            if (interchangePn) {
              await tx.partInterchange.upsert({
                where: {
                  partId_altPartNumber: { partId: existing.id, altPartNumber: interchangePn },
                },
                update: { brand: interchangeBrand },
                create: {
                  partId: existing.id,
                  altPartNumber: interchangePn,
                  brand: interchangeBrand,
                },
              });
            }

            if (stockVal !== null) {
              const curOnHand = existing.stock?.qtyOnHand ?? 0;
              const curReserved = existing.stock?.qtyReserved ?? 0;
              if (stockVal < curReserved) {
                throw new Error(
                  `Stok fisik (${stockVal}) lebih kecil dari qtyReserved (${curReserved}).`
                );
              }
              const delta = stockVal - curOnHand;
              if (delta !== 0) {
                await tx.inventoryStock.upsert({
                  where: { partId: existing.id },
                  update: { qtyOnHand: stockVal },
                  create: { partId: existing.id, qtyOnHand: stockVal, qtyReserved: 0 },
                });
                await tx.stockLedger.create({
                  data: {
                    partId: existing.id,
                    movementType: "ADJUSTMENT",
                    qtyDelta: delta,
                    balanceAfter: stockVal,
                    refType: "EXCEL_IMPORT",
                    refNumber: generateDocNumber("ADJ"),
                    actorName,
                    notes: "Penyesuaian stok via Import Excel",
                  },
                });
              }
            }
          });
          updated++;
        }
      } catch (err) {
        skipped++;
        errors.push(
          `Baris ${rowNum} (${partNumber}): ${err instanceof Error ? err.message : "Gagal disimpan."}`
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
