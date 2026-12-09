"use client";

import React, { useEffect, useState } from "react";

export default function CompanySettingsPage() {
  const [form, setForm] = useState({
    companyName: "",
    tagline: "",
    address: "",
    phone: "",
    email: "",
    logoUrl: "/company-logo.png",
    poTerms: "",
    appBaseUrl: "https://scm.hml.my.id",
    n8nWebhookUrl: "",
    n8nWebhookSecret: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/company-profile", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.data) {
          setForm({
            companyName: json.data.companyName ?? "",
            tagline: json.data.tagline ?? "",
            address: json.data.address ?? "",
            phone: json.data.phone ?? "",
            email: json.data.email ?? "",
            logoUrl: json.data.logoUrl ?? "/company-logo.png",
            poTerms: json.data.poTerms ?? "",
            appBaseUrl: json.data.appBaseUrl ?? "https://scm.hml.my.id",
            n8nWebhookUrl: json.data.n8nWebhookUrl ?? "",
            n8nWebhookSecret: json.data.n8nWebhookSecret ?? "",
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) {
      setFeedback({ type: "err", text: "Ukuran file logo maksimal 500 KB." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setForm((prev) => ({ ...prev, logoUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/company-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan pengaturan kop surat.");
      setFeedback({ type: "ok", text: "Pengaturan Kop Surat & Logo berhasil disimpan. Seluruh dokumen cetak akan langsung memakai kop terbaru." });
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal menyimpan." });
    } finally {
      setSaving(false);
    }
  }

  async function handleTestWebhook() {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/notify/test", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mengirim test webhook.");
      setFeedback({
        type: "ok",
        text: `Test Webhook berhasil dikirim ke n8n (HTTP ${json.data.status}). Periksa log eksekusi workflow n8n Anda.`,
      });
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Test gagal." });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[#d8d5cc] pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
          Pengaturan Kop Surat & Logo Dokumen
        </h1>
        <p className="mt-1 text-sm text-[#4f5663]">
          Atur identitas perusahaan yang tampil otomatis pada semua dokumen cetak (PO, PR, WO, GI, GR, dan Retur).
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded border p-3 text-sm font-medium ${
            feedback.type === "ok"
              ? "border-[#86efac] bg-[#dcfce7] text-[#14532d]"
              : "border-[#fca5a5] bg-[#fee2e2] text-[#7f1d1d]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="rounded border border-[#d8d5cc] bg-white p-6 text-sm text-[#4f5663]">
          Memuat profil perusahaan...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form onSubmit={handleSubmit} className="space-y-4 rounded border border-[#d8d5cc] bg-white p-5 lg:col-span-6">
            <div>
              <label htmlFor="cp-name" className="mb-1 block text-xs font-semibold">Nama Perusahaan *</label>
              <input id="cp-name" required value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
            </div>
            <div>
              <label htmlFor="cp-tag" className="mb-1 block text-xs font-semibold">Sub-Judul / Divisi</label>
              <input id="cp-tag" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
            </div>
            <div>
              <label htmlFor="cp-addr" className="mb-1 block text-xs font-semibold">Alamat Site / Kantor</label>
              <textarea id="cp-addr" rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded border border-[#d8d5cc] p-3 text-sm" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="cp-phone" className="mb-1 block text-xs font-semibold">Telepon / WA Kantor</label>
                <input id="cp-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
              </div>
              <div>
                <label htmlFor="cp-email" className="mb-1 block text-xs font-semibold">Email Resmi</label>
                <input id="cp-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
              </div>
            </div>
            <div>
              <label htmlFor="cp-logo" className="mb-1 block text-xs font-semibold">Logo Perusahaan (Default: Logo Maroon HML)</label>
              <div className="flex flex-wrap items-center gap-3">
                <input id="cp-logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoUpload} className="text-xs" />
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, logoUrl: "/company-logo.png" }))}
                  className="min-h-9 rounded border border-[#d8d5cc] px-3 text-xs font-semibold hover:bg-[#ebe9e2]"
                >
                  Reset ke Logo Default
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="cp-terms" className="mb-1 block text-xs font-semibold">Syarat &amp; Ketentuan Standar PO</label>
              <textarea id="cp-terms" rows={4} value={form.poTerms} onChange={(e) => setForm({ ...form, poTerms: e.target.value })} className="w-full rounded border border-[#d8d5cc] p-3 text-xs" />
            </div>

            <div className="border-t border-[#ebe9e2] pt-4 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[#7a0000]">
                Integrasi Notifikasi WhatsApp &amp; Email (Webhook n8n)
              </div>
              <div>
                <label htmlFor="cp-url" className="mb-1 block text-xs font-semibold">URL Aplikasi (untuk link di WA/Email)</label>
                <input id="cp-url" placeholder="https://scm.hml.my.id" value={form.appBaseUrl} onChange={(e) => setForm({ ...form, appBaseUrl: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-xs" />
              </div>
              <div>
                <label htmlFor="cp-n8n" className="mb-1 block text-xs font-semibold">n8n Production Webhook URL (POST)</label>
                <input id="cp-n8n" placeholder="https://n8n.domain-anda.com/webhook/hml-erp-notify" value={form.n8nWebhookUrl} onChange={(e) => setForm({ ...form, n8nWebhookUrl: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-xs" />
              </div>
              <div>
                <label htmlFor="cp-sec" className="mb-1 block text-xs font-semibold">Webhook Secret Header (Opsional: x-hml-webhook-secret)</label>
                <input id="cp-sec" placeholder="Kosongkan jika tidak pakai secret" value={form.n8nWebhookSecret} onChange={(e) => setForm({ ...form, n8nWebhookSecret: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-xs" />
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="submit" disabled={saving} className="min-h-11 flex-1 rounded bg-[#7a0000] px-4 text-sm font-semibold text-white hover:bg-[#5c0000] disabled:opacity-60">
                {saving ? "Menyimpan..." : "Simpan Semua Pengaturan"}
              </button>
              <button
                type="button"
                disabled={testing || !form.n8nWebhookUrl}
                onClick={handleTestWebhook}
                className="min-h-11 rounded border border-[#1c2229] bg-white px-4 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2] disabled:opacity-50"
              >
                {testing ? "Mengirim..." : "Test Webhook n8n"}
              </button>
            </div>
          </form>

          {/* Live Preview Kop Surat */}
          <section className="rounded border border-[#d8d5cc] bg-white p-5 lg:col-span-6">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#4f5663]">
              Pratinjau Kop Surat (Live Preview)
            </h2>
            <div className="rounded border border-[#e5e7eb] p-5">
              <div className="flex items-start justify-between gap-4 border-b-[3px] border-double border-[#7a0000] pb-4">
                <div className="flex items-center gap-3">
                  <img
                    src={form.logoUrl || "/company-logo.png"}
                    alt="Pratinjau Logo Perusahaan"
                    width={64}
                    height={48}
                    className="h-12 w-auto max-w-[80px] object-contain"
                  />
                  <div>
                    <div className="text-base font-bold text-[#7a0000]">
                      {form.companyName || "Nama Perusahaan"}
                    </div>
                    {form.tagline && <div className="text-xs font-semibold text-[#374151]">{form.tagline}</div>}
                    {form.address && <div className="mt-0.5 text-[11px] text-[#4b5563]">{form.address}</div>}
                    {(form.phone || form.email) && (
                      <div className="text-[11px] text-[#4b5563]">
                        {[form.phone ? `Telp: ${form.phone}` : null, form.email ? `Email: ${form.email}` : null]
                          .filter(Boolean)
                          .join(" | ")}
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-bold uppercase text-[#7a0000]">PURCHASE ORDER</div>
                  <div className="font-mono text-xs font-bold text-[#111827]">PO-20261207-0001</div>
                </div>
              </div>
              <p className="mt-4 text-xs text-[#6b7280]">
                Kop surat di atas akan tampil di bagian atas setiap dokumen cetak (PO, PR, WO, GI, GR, Retur, dan Core Return) lengkap dengan QR Code nomor dokumen dan kolom tanda tangan.
              </p>
            </div>

            <div className="mt-5 rounded border border-[#d8d5cc] bg-[#f9f8f5] p-4 text-xs">
              <h3 className="font-bold text-[#16191d]">Panduan Mapping Payload di n8n (WAHA &amp; Email)</h3>
              <p className="mt-1 text-[#4f5663]">
                Event otomatis yang dikirim: <code className="font-mono">RFQ_INVITED</code>,{" "}
                <code className="font-mono">QUOTE_SUBMITTED</code>,{" "}
                <code className="font-mono">PO_ISSUED</code>, dan{" "}
                <code className="font-mono">EMERGENCY_WO</code>.
              </p>
              <ul className="mt-2 space-y-1 font-mono text-[11px] text-[#16191d]">
                <li>WAHA chatId: <strong>{"{{ $json.body.recipient.chatId }}"}</strong></li>
                <li>WAHA text: <strong>{"{{ $json.body.whatsappText }}"}</strong></li>
                <li>Email tujuan: <strong>{"{{ $json.body.recipient.email }}"}</strong></li>
                <li>Email subject: <strong>{"{{ $json.body.subject }}"}</strong></li>
              </ul>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
