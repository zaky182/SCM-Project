"use client";

import React, { useCallback, useEffect, useState } from "react";

interface VendorOption {
  id: string;
  code: string;
  name: string;
}

interface UserRow {
  id: string;
  username: string;
  name: string;
  email: string | null;
  role: string;
  vendorId: string | null;
  isActive: boolean;
  vendor: { code: string; name: string } | null;
}

const ROLE_OPTIONS = [
  { value: "ADMIN", label: "ADMIN (IT / Site Manager)" },
  { value: "PLANT_MANAGER", label: "PLANT_MANAGER (Plant Supervisor / Manager)" },
  { value: "PLANT_PLANNER", label: "PLANT_PLANNER (Plant Planner / Admin)" },
  { value: "MECHANIC_OPERATOR", label: "MECHANIC_OPERATOR (Mekanik / Operator)" },
  { value: "SCM_MANAGER", label: "SCM_MANAGER (SCM Manager)" },
  { value: "PURCHASING", label: "PURCHASING (Purchasing Officer)" },
  { value: "WAREHOUSE", label: "WAREHOUSE (Warehouse Keeper)" },
  { value: "VENDOR", label: "VENDOR (Akun Vendor Portal)" },
];

export default function UsersSettingsPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [vendors, setVendors] = useState<VendorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    username: "",
    name: "",
    email: "",
    password: "",
    role: "PLANT_PLANNER",
    vendorId: "",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uRes, vRes] = await Promise.all([
        fetch("/api/users", { cache: "no-store" }),
        fetch("/api/vendors", { cache: "no-store" }),
      ]);
      const [uJson, vJson] = await Promise.all([uRes.json(), vRes.json()]);
      if (!uRes.ok) throw new Error(uJson.error || "Gagal memuat daftar user.");
      setUsers(uJson.data);
      if (vRes.ok) setVendors(vJson.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          vendorId: form.role === "VENDOR" ? form.vendorId : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal membuat user.");
      setFeedback({ type: "ok", text: `Akun ${json.data.username} (${json.data.role}) berhasil dibuat.` });
      setForm({ username: "", name: "", email: "", password: "", role: "PLANT_PLANNER", vendorId: "" });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Gagal membuat user." });
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(user: UserRow) {
    setFeedback(null);
    const res = await fetch(`/api/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !user.isActive }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback({ type: "err", text: json.error || "Gagal mengubah status akun." });
      return;
    }
    setFeedback({
      type: "ok",
      text: `Akun ${user.username} ${user.isActive ? "dinonaktifkan" : "diaktifkan kembali"}.`,
    });
    await loadAll();
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[#d8d5cc] pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-[#16191d]">
          Manajemen User &amp; Role (Internal + Vendor Portal)
        </h1>
        <p className="mt-1 text-sm text-[#4f5663]">
          Buat akun untuk tim Plant, SCM, serta akun khusus Vendor agar vendor dapat login dan mengunggah quotation mereka sendiri.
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleCreateUser} className="space-y-3 rounded border border-[#d8d5cc] bg-white p-5 lg:col-span-5">
          <h2 className="text-base font-bold text-[#16191d]">Buat Akun User Baru</h2>
          <div>
            <label htmlFor="nu-name" className="mb-1 block text-xs font-semibold">Nama Lengkap / PIC *</label>
            <input id="nu-name" required placeholder="Misal: Budi Santoso / Sales PT Blessindo" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="nu-user" className="mb-1 block text-xs font-semibold">Username *</label>
              <input id="nu-user" required placeholder="budi.plant" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm" />
            </div>
            <div>
              <label htmlFor="nu-pass" className="mb-1 block text-xs font-semibold">Password *</label>
              <input id="nu-pass" type="password" required minLength={6} placeholder="Min. 6 karakter" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
            </div>
          </div>
          <div>
            <label htmlFor="nu-role" className="mb-1 block text-xs font-semibold">Role Akses *</label>
            <select id="nu-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] bg-white px-3 text-sm">
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
          {form.role === "VENDOR" && (
            <div>
              <label htmlFor="nu-vendor" className="mb-1 block text-xs font-semibold text-[#7a0000]">
                Tautkan ke Perusahaan di Master Vendor *
              </label>
              <select id="nu-vendor" required value={form.vendorId} onChange={(e) => setForm({ ...form, vendorId: e.target.value })} className="min-h-11 w-full rounded border border-[#7a0000] bg-white px-3 text-sm">
                <option value="">Pilih perusahaan vendor...</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>{v.code} | {v.name}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="nu-email" className="mb-1 block text-xs font-semibold">Email (Opsional)</label>
            <input id="nu-email" type="email" placeholder="user@perusahaan.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm" />
          </div>
          <button type="submit" disabled={submitting} className="min-h-11 w-full rounded bg-[#d97706] text-sm font-semibold text-white hover:bg-[#b45309] disabled:opacity-60">
            {submitting ? "Menyimpan..." : "Simpan Akun User"}
          </button>
        </form>

        <section className="overflow-x-auto rounded border border-[#d8d5cc] bg-white lg:col-span-7">
          <div className="border-b border-[#ebe9e2] px-4 py-3">
            <h2 className="text-sm font-bold text-[#16191d]">Daftar Akun Terdaftar ({users.length})</h2>
          </div>
          {loading ? (
            <div className="p-6 text-sm text-[#4f5663]">Memuat daftar user...</div>
          ) : error ? (
            <div className="p-6 text-sm text-[#7f1d1d]">{error}</div>
          ) : (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-[#d8d5cc] bg-[#f9f8f5] text-xs uppercase text-[#4f5663]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Nama &amp; Username</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe9e2]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#16191d]">{u.name}</div>
                      <div className="font-mono text-xs text-[#4f5663]">
                        @{u.username}
                        {u.vendor ? ` | Vendor: ${u.vendor.name}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#16191d]">{u.role}</td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <span className={u.isActive ? "font-bold text-[#15803d]" : "font-bold text-[#b91c1c]"}>
                        {u.isActive ? "AKTIF" : "NONAKTIF"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleActive(u)}
                        className="min-h-9 rounded border border-[#d8d5cc] px-3 text-xs font-semibold hover:bg-[#ebe9e2]"
                      >
                        {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
