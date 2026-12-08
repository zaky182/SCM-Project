"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";

export interface CompanyProfileData {
  companyName: string;
  tagline: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logoUrl: string;
  poTerms: string | null;
}

interface SignatureSlot {
  role: string;
  name?: string | null;
}

interface PrintDocumentFrameProps {
  profile: CompanyProfileData;
  docTitle: string;
  docSubtitle?: string;
  docNumber: string;
  docDate: string;
  statusLabel?: string;
  isUrgent?: boolean;
  signatures: SignatureSlot[];
  children: React.ReactNode;
}

export function PrintDocumentFrame({
  profile,
  docTitle,
  docSubtitle,
  docNumber,
  docDate,
  statusLabel,
  isUrgent,
  signatures,
  children,
}: PrintDocumentFrameProps) {
  const router = useRouter();
  const [qrUrl, setQrUrl] = useState<string>("");

  useEffect(() => {
    QRCode.toDataURL(docNumber, { width: 120, margin: 1 })
      .then(setQrUrl)
      .catch(() => setQrUrl(""));
  }, [docNumber]);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = docNumber;
    return () => {
      document.title = prevTitle;
    };
  }, [docNumber]);

  return (
    <div className="space-y-4">
      {/* Toolbar Cetak (hilang saat print) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#d8d5cc] bg-white p-3 print:hidden">
        <button
          type="button"
          onClick={() => router.back()}
          className="min-h-10 rounded border border-[#d8d5cc] px-4 text-xs font-semibold text-[#16191d] hover:bg-[#ebe9e2]"
        >
          Kembali
        </button>
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#4f5663]">
            Pilih &quot;Save as PDF&quot; pada dialog print untuk menyimpan file PDF.
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-10 rounded bg-[#7a0000] px-5 text-xs font-semibold text-white hover:bg-[#5c0000]"
          >
            Cetak / Simpan PDF
          </button>
        </div>
      </div>

      {/* Lembar Dokumen A4 */}
      <article className="mx-auto max-w-[210mm] rounded border border-[#d8d5cc] bg-white p-6 text-[#111827] shadow-none sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0">
        {/* Kop Surat Perusahaan */}
        <header className="flex items-start justify-between gap-4 border-b-[3px] border-double border-[#7a0000] pb-4">
          <div className="flex items-center gap-4">
            <img
              src={profile.logoUrl || "/company-logo.png"}
              alt={`Logo ${profile.companyName}`}
              width={72}
              height={54}
              className="h-14 w-auto max-w-[92px] object-contain"
            />
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#7a0000] sm:text-xl">
                {profile.companyName}
              </h1>
              {profile.tagline && (
                <div className="text-xs font-semibold text-[#374151]">{profile.tagline}</div>
              )}
              {profile.address && (
                <div className="mt-0.5 text-[11px] text-[#4b5563]">{profile.address}</div>
              )}
              {(profile.phone || profile.email) && (
                <div className="text-[11px] text-[#4b5563]">
                  {[profile.phone ? `Telp: ${profile.phone}` : null, profile.email ? `Email: ${profile.email}` : null]
                    .filter(Boolean)
                    .join("  |  ")}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3 text-right">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#7a0000]">
                {docTitle}
              </div>
              {docSubtitle && <div className="text-[10px] text-[#4b5563]">{docSubtitle}</div>}
              <div className="mt-1 font-mono text-sm font-bold text-[#111827]">{docNumber}</div>
              <div className="font-mono text-[11px] text-[#4b5563]">{docDate}</div>
              {(statusLabel || isUrgent) && (
                <div className="mt-1 flex justify-end gap-1">
                  {isUrgent && (
                    <span className="rounded border border-[#991b1b] bg-[#fee2e2] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#991b1b]">
                      EMERGENCY
                    </span>
                  )}
                  {statusLabel && (
                    <span className="rounded border border-[#d1d5db] bg-[#f3f4f6] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#1f2937]">
                      {statusLabel.replaceAll("_", " ")}
                    </span>
                  )}
                </div>
              )}
            </div>
            {qrUrl && (
              <img
                src={qrUrl}
                alt={`QR ${docNumber}`}
                width={64}
                height={64}
                className="h-16 w-16 border border-[#e5e7eb] p-0.5"
              />
            )}
          </div>
        </header>

        {/* Isi Dokumen */}
        <div className="mt-5 space-y-5 text-xs">{children}</div>

        {/* Blok Tanda Tangan */}
        <footer className="mt-10 break-inside-avoid border-t border-[#e5e7eb] pt-6">
          <div
            className="grid gap-6 text-center text-xs"
            style={{ gridTemplateColumns: `repeat(${signatures.length}, minmax(0, 1fr))` }}
          >
            {signatures.map((sig) => (
              <div key={sig.role} className="flex flex-col items-center">
                <div className="font-semibold text-[#374151]">{sig.role}</div>
                <div className="h-16 w-full" />
                <div className="w-40 border-t border-[#374151] pt-1 font-medium text-[#111827]">
                  {sig.name || "( ........................... )"}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between border-t border-[#f3f4f6] pt-2 font-mono text-[10px] text-[#6b7280]">
            <span>Dicetak melalui PlantSCM ERP</span>
            <span>Dokumen: {docNumber}</span>
          </div>
        </footer>
      </article>
    </div>
  );
}
