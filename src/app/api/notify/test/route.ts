import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getWebhookConfig, sendN8nNotification } from "@/lib/notify";
import { handleApiError } from "@/lib/api-error";

export async function POST() {
  try {
    const auth = await requireAuth(["ADMIN"]);
    if (auth.errorResponse) return auth.errorResponse;

    const cfg = await getWebhookConfig();
    if (!cfg.webhookUrl) {
      return NextResponse.json(
        { error: "Isi dan simpan n8n Webhook URL terlebih dahulu sebelum melakukan test." },
        { status: 400 }
      );
    }

    const res = await sendN8nNotification({
      event: "TEST_NOTIFICATION",
      recipient: {
        name: auth.user.name,
        phone: cfg.companyPhone,
        email: cfg.companyEmail || auth.user.email,
      },
      subject: `[TEST] Koneksi Webhook HML ERP - ${cfg.companyName}`,
      whatsappText: `*TEST NOTIFIKASI HML ERP*\n${cfg.companyName}\n\nKoneksi webhook dari HML ERP ke n8n berhasil terhubung.\nPortal: ${cfg.appBaseUrl}`,
      data: {
        triggeredBy: auth.user.username,
      },
    });

    if (!res.sent) {
      return NextResponse.json(
        { error: `Gagal mengirim ke n8n Webhook: ${res.reason}` },
        { status: 502 }
      );
    }

    return NextResponse.json({
      data: { ok: true, status: res.status },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
