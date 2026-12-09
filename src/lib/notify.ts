import { prisma } from "@/lib/prisma";

export type NotifyEventType =
  | "RFQ_INVITED"
  | "QUOTE_SUBMITTED"
  | "PO_ISSUED"
  | "EMERGENCY_WO"
  | "TEST_NOTIFICATION";

export interface NotifyRecipient {
  name: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface NotifyPayloadInput {
  event: NotifyEventType;
  recipient: NotifyRecipient;
  subject: string;
  whatsappText: string;
  data?: Record<string, unknown>;
}

export function normalizePhoneE164(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("62")) return digits;
  return digits;
}

export async function getWebhookConfig() {
  const profile = await prisma.companyProfile.findUnique({
    where: { id: "default" },
  });

  const webhookUrl =
    profile?.n8nWebhookUrl?.trim() || process.env.N8N_WEBHOOK_URL?.trim() || "";
  const webhookSecret =
    profile?.n8nWebhookSecret?.trim() || process.env.N8N_WEBHOOK_SECRET?.trim() || "";
  const appBaseUrl = (
    profile?.appBaseUrl?.trim() ||
    process.env.APP_BASE_URL?.trim() ||
    "https://scm.hml.my.id"
  ).replace(/\/$/, "");
  const companyName = profile?.companyName || "PT HARAPAN MITRA LESTARI";

  return {
    webhookUrl,
    webhookSecret,
    appBaseUrl,
    companyName,
    companyPhone: profile?.phone || null,
    companyEmail: profile?.email || null,
  };
}

export async function sendN8nNotification(
  input: NotifyPayloadInput
): Promise<{ sent: boolean; status?: number; reason?: string }> {
  try {
    const cfg = await getWebhookConfig();
    if (!cfg.webhookUrl) {
      return { sent: false, reason: "N8N Webhook URL belum diatur." };
    }

    const phoneE164 = normalizePhoneE164(input.recipient.phone);
    const chatId = phoneE164 ? `${phoneE164}@c.us` : null;

    const body = {
      event: input.event,
      timestamp: new Date().toISOString(),
      companyName: cfg.companyName,
      appBaseUrl: cfg.appBaseUrl,
      recipient: {
        name: input.recipient.name,
        contactPerson: input.recipient.contactPerson ?? null,
        phone: input.recipient.phone ?? null,
        phoneE164,
        chatId,
        email: input.recipient.email ?? null,
      },
      subject: input.subject,
      whatsappText: input.whatsappText,
      data: input.data ?? {},
    };

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (cfg.webhookSecret) {
      headers["x-hml-webhook-secret"] = cfg.webhookSecret;
    }

    const res = await fetch(cfg.webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return { sent: false, status: res.status, reason: `HTTP ${res.status}` };
    }
    return { sent: true, status: res.status };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Gagal menghubungi n8n Webhook.",
    };
  }
}
