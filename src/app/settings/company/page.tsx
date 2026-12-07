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
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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
            <button type="submit" disabled={saving} className="min-h-11 w-full rounded bg-[#7a0000] px-4 text-sm font-semibold text-white hover:bg-[#5c0000] disabled:opacity-60">
              {saving ? "Menyimpan..." : "Simpan Pengaturan Kop Surat"}
            </button>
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
          </section>
        </div>
      )}
    </div>
  );
}
