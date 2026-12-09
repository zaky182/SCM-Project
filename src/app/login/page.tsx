"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [hasUsers, setHasUsers] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [setupForm, setSetupForm] = useState({
    username: "admin",
    name: "",
    email: "",
    password: "",
  });

  useEffect(() => {
    fetch("/api/auth/status", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.user) {
          router.replace(json.user.role === "VENDOR" ? "/vendor-portal" : "/");
          return;
        }
        setHasUsers(Boolean(json.hasUsers));
      })
      .catch(() => setHasUsers(true))
      .finally(() => setChecking(false));
  }, [router]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(loginForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal login.");
      router.replace(json.data.role === "VENDOR" ? "/vendor-portal" : "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal login.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSetupAdmin(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(setupForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal membuat akun Admin.");
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal setup Admin.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f3ef] px-4 py-10">
      <div className="w-full max-w-md rounded border border-[#d8d5cc] bg-white p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3 border-b border-[#ebe9e2] pb-5">
          <img
            src="/company-logo.png"
            alt="Logo PT Harapan Mitra Lestari"
            width={52}
            height={40}
            className="h-11 w-auto object-contain"
          />
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[#7a0000]">
              PT Harapan Mitra Lestari
            </h1>
            <p className="text-xs font-medium text-[#4f5663]">
              HML ERP | Plant Maintenance, SCM &amp; Vendor Portal
            </p>
          </div>
        </div>

        {checking ? (
          <div className="py-6 text-center text-sm text-[#4f5663]">
            Memeriksa status sesi...
          </div>
        ) : !hasUsers ? (
          <form onSubmit={handleSetupAdmin} className="space-y-4">
            <div className="rounded border border-[#fcd34d] bg-[#fef3c7] p-3 text-xs text-[#78350f]">
              <strong>Setup Awal:</strong> Belum ada akun terdaftar di sistem. Buat akun{" "}
              <strong>Administrator</strong> pertama untuk mengelola user Plant, SCM, dan Vendor.
            </div>
            {error && (
              <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-3 text-xs font-medium text-[#7f1d1d]">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="s-name" className="mb-1 block text-xs font-semibold">Nama Lengkap Admin *</label>
              <input
                id="s-name"
                required
                placeholder="Nama Anda"
                value={setupForm.name}
                onChange={(e) => setSetupForm({ ...setupForm, name: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="s-user" className="mb-1 block text-xs font-semibold">Username *</label>
              <input
                id="s-user"
                required
                value={setupForm.username}
                onChange={(e) => setSetupForm({ ...setupForm, username: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="s-email" className="mb-1 block text-xs font-semibold">Email (Opsional)</label>
              <input
                id="s-email"
                type="email"
                placeholder="admin@hml.my.id"
                value={setupForm.email}
                onChange={(e) => setSetupForm({ ...setupForm, email: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="s-pass" className="mb-1 block text-xs font-semibold">Password (Min. 6 karakter) *</label>
              <input
                id="s-pass"
                type="password"
                required
                minLength={6}
                value={setupForm.password}
                onChange={(e) => setSetupForm({ ...setupForm, password: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-11 w-full rounded bg-[#7a0000] text-sm font-semibold text-white hover:bg-[#5c0000] disabled:opacity-60"
            >
              {submitting ? "Menyiapkan Akun..." : "Buat Akun Admin & Masuk"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#16191d]">Masuk ke Sistem</h2>
              <p className="text-xs text-[#4f5663]">
                Gunakan akun internal (Plant / SCM) atau akun Vendor Portal Anda.
              </p>
            </div>
            {error && (
              <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-3 text-xs font-medium text-[#7f1d1d]">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="l-user" className="mb-1 block text-xs font-semibold">Username *</label>
              <input
                id="l-user"
                required
                autoComplete="username"
                placeholder="Masukkan username"
                value={loginForm.username}
                onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="l-pass" className="mb-1 block text-xs font-semibold">Password *</label>
              <input
                id="l-pass"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Masukkan password"
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                className="min-h-11 w-full rounded border border-[#d8d5cc] px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-11 w-full rounded bg-[#1c2229] text-sm font-semibold text-white hover:bg-[#27303a] disabled:opacity-60"
            >
              {submitting ? "Memverifikasi..." : "Masuk"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
