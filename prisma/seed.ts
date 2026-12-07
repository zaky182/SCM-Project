import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const bins = await Promise.all([
    prisma.binLocation.upsert({
      where: { code: "A-01-01" },
      update: {},
      create: { code: "A-01-01", zone: "A", rack: "01", shelf: "01", description: "Filter & Fast Moving" },
    }),
    prisma.binLocation.upsert({
      where: { code: "B-02-01" },
      update: {},
      create: { code: "B-02-01", zone: "B", rack: "02", shelf: "01", description: "Hydraulic Hose & Seal Kit" },
    }),
    prisma.binLocation.upsert({
      where: { code: "C-01-02" },
      update: {},
      create: { code: "C-01-02", zone: "C", rack: "01", shelf: "02", description: "Lubricant & Drum Area" },
    }),
  ]);

  const units = [
    {
      code: "EX-01",
      name: "Excavator PC200-8 #01",
      model: "Komatsu PC200-8",
      category: "Excavator",
      serialNumber: "KMTPC200-88121",
      status: "READY" as const,
      currentHm: 4230,
      currentKm: 0,
      nextPmHm: 4250,
    },
    {
      code: "DT-04",
      name: "Dump Truck FM260JD #04",
      model: "Hino FM260JD",
      category: "Dump Truck",
      serialNumber: "HINO-FM260-04412",
      status: "BREAKDOWN" as const,
      currentHm: 6810,
      currentKm: 112450,
      nextPmHm: 7000,
    },
    {
      code: "DZ-02",
      name: "Bulldozer D85ESS #02",
      model: "Komatsu D85ESS-2",
      category: "Dozer",
      serialNumber: "KMTD85-20491",
      status: "MAINTENANCE" as const,
      currentHm: 5500,
      currentKm: 0,
      nextPmHm: 5500,
    },
  ];

  for (const unit of units) {
    await prisma.unit.upsert({
      where: { code: unit.code },
      update: {},
      create: unit,
    });
  }

  const parts = [
    {
      partNumber: "600-211-1340",
      name: "Oil Filter Engine PC200-8",
      category: "FAST_MOVING" as const,
      uom: "PCS",
      compatibleModels: "Komatsu PC200-8",
      minStock: 4,
      maxStock: 20,
      reorderPoint: 6,
      requiresCoreReturn: false,
      binLocationId: bins[0].id,
      initialQty: 12,
      interchange: { altPartNumber: "LF9009", brand: "Fleetguard" },
    },
    {
      partNumber: "600-319-3610",
      name: "Fuel Filter Main PC200-8",
      category: "FAST_MOVING" as const,
      uom: "PCS",
      compatibleModels: "Komatsu PC200-8, D85ESS-2",
      minStock: 4,
      maxStock: 16,
      reorderPoint: 6,
      requiresCoreReturn: false,
      binLocationId: bins[0].id,
      initialQty: 3,
      interchange: { altPartNumber: "FF5488", brand: "Fleetguard" },
    },
    {
      partNumber: "707-99-58110",
      name: "Seal Kit Boom Cylinder",
      category: "SLOW_MOVING" as const,
      uom: "SET",
      compatibleModels: "Komatsu PC200-8",
      minStock: 1,
      maxStock: 4,
      reorderPoint: 2,
      requiresCoreReturn: false,
      binLocationId: bins[1].id,
      initialQty: 2,
      interchange: null,
    },
    {
      partNumber: "2420-12-9010",
      name: "Alternator Assembly 24V",
      category: "MAJOR_COMPONENT" as const,
      uom: "UNIT",
      compatibleModels: "Hino FM260JD",
      minStock: 1,
      maxStock: 2,
      reorderPoint: 1,
      requiresCoreReturn: true,
      binLocationId: bins[1].id,
      initialQty: 1,
      interchange: null,
    },
  ];

  for (const p of parts) {
    const { initialQty, interchange, ...partData } = p;
    const createdPart = await prisma.part.upsert({
      where: { partNumber: partData.partNumber },
      update: {},
      create: {
        ...partData,
        stock: {
          create: {
            qtyOnHand: initialQty,
            qtyReserved: 0,
          },
        },
        ...(interchange
          ? {
              interchanges: {
                create: interchange,
              },
            }
          : {}),
      },
    });

    const existingLedger = await prisma.stockLedger.findFirst({
      where: { partId: createdPart.id, refNumber: "SEED-INIT" },
    });

    if (!existingLedger) {
      await prisma.stockLedger.create({
        data: {
          partId: createdPart.id,
          movementType: "ADJUSTMENT",
          qtyDelta: initialQty,
          balanceAfter: initialQty,
          refType: "INITIAL_STOCK",
          refNumber: "SEED-INIT",
          actorName: "System Seed",
          notes: "Stok awal contoh untuk pengujian awal",
        },
      });
    }
  }

  console.log("Seed selesai: Bin, Unit, Part, dan Stok Awal berhasil dibuat.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
