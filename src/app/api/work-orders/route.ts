import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateDocNumber } from "@/lib/doc-number";
import { getWebhookConfig, sendN8nNotification } from "@/lib/notify";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createWorkOrderSchema = z.object({
  unitId: z.string().trim().optional().nullable(),
  type: z
    .enum(["PM", "CORRECTIVE", "EMERGENCY", "BACKLOG", "OVERHAUL", "WORKSHOP_CONSUMABLE"])
    .default("CORRECTIVE"),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "CRITICAL"]).default("NORMAL"),
  title: z.string().trim().min(3, "Judul pekerjaan minimal 3 karakter"),
  description: z.string().trim().optional().nullable(),
  isEmergency: z.boolean().default(false),
  assignedMechanic: z.string().trim().optional().nullable(),
  openedBy: z.string().trim().min(2, "Nama pembuat WO wajib diisi"),
});

export async function GET(request: NextRequest) {
  try {
    const status = request.nextUrl.searchParams.get("status");

    const workOrders = await prisma.workOrder.findMany({
      where:
        status && status !== "ALL"
          ? { status: status as "DRAFT" | "OPEN" | "WAITING_PART" | "IN_PROGRESS" | "COMPLETED" | "CLOSED" }
          : undefined,
      include: {
        unit: { select: { id: true, code: true, name: true, model: true, currentHm: true } },
        materialRequests: {
          include: {
            items: {
              include: {
                part: {
                  select: {
                    id: true,
                    partNumber: true,
                    name: true,
                    uom: true,
                    stock: { select: { qtyOnHand: true, qtyReserved: true } },
                  },
                },
              },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        goodsIssues: {
          include: {
            items: {
              include: {
                part: { select: { partNumber: true, name: true, uom: true } },
              },
            },
          },
          orderBy: { issuedAt: "desc" },
        },
      },
      orderBy: [{ isEmergency: "desc" }, { openedAt: "desc" }],
    });

    return NextResponse.json({ data: workOrders });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createWorkOrderSchema.parse(body);

    const isWorkshopConsumable = parsed.type === "WORKSHOP_CONSUMABLE";
    if (!isWorkshopConsumable && !parsed.unitId) {
      throw new Error("Unit wajib dipilih kecuali untuk tipe Workshop Consumable.");
    }

    const isEmergency = parsed.isEmergency || parsed.type === "EMERGENCY";

    const created = await prisma.$transaction(async (tx) => {
      let hmAtOpen: number | null = null;
      if (parsed.unitId) {
        const unit = await tx.unit.findUniqueOrThrow({ where: { id: parsed.unitId } });
        hmAtOpen = unit.currentHm;

        const nextStatus =
          isEmergency || parsed.type === "CORRECTIVE" ? "BREAKDOWN" : "MAINTENANCE";
        await tx.unit.update({
          where: { id: parsed.unitId },
          data: { status: nextStatus },
        });
      }

      return tx.workOrder.create({
        data: {
          woNumber: generateDocNumber("WO"),
          unitId: parsed.unitId || null,
          type: isEmergency ? "EMERGENCY" : parsed.type,
          priority: isEmergency ? "CRITICAL" : parsed.priority,
          status: "OPEN",
          title: parsed.title,
          description: parsed.description || null,
          hmAtOpen,
          isEmergency,
          postApprovalStatus: isEmergency ? "PENDING" : "NOT_REQUIRED",
          assignedMechanic: parsed.assignedMechanic || null,
          openedBy: parsed.openedBy,
        },
        include: {
          unit: { select: { id: true, code: true, name: true, model: true } },
        },
      });
    });

    if (created.isEmergency) {
      const cfg = await getWebhookConfig();
      if (cfg.webhookUrl) {
        await sendN8nNotification({
          event: "EMERGENCY_WO",
          recipient: {
            name: `Plant Supervisor ${cfg.companyName}`,
            phone: cfg.companyPhone,
            email: cfg.companyEmail,
          },
          subject: `[EMERGENCY WO] ${created.woNumber} (${created.unit?.code ?? "WORKSHOP"})`,
          whatsappText: `*ALERT EMERGENCY WORK ORDER*\n${cfg.companyName}\n\nNo. WO: *${created.woNumber}*\nUnit: *${created.unit ? `${created.unit.code} (${created.unit.model})` : "WORKSHOP"}*\nKeluhan: ${created.title}\nDibuat oleh: ${created.openedBy}\n\nPerlu Post-Approval di:\n${cfg.appBaseUrl}/plant/work-orders`,
          data: {
            woId: created.id,
            woNumber: created.woNumber,
            unitCode: created.unit?.code ?? null,
            title: created.title,
            openedBy: created.openedBy,
          },
        });
      }
    }

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
