"use client";

import React, { useEffect, useRef, useState } from "react";

interface QrCameraModalProps {
  onDetected: (decodedText: string) => void;
  onClose: () => void;
}

export function QrCameraModal({ onDetected, onClose }: QrCameraModalProps) {
  const [camError, setCamError] = useState<string | null>(null);
  const [starting, setStarting] = useState(true);
  const handledRef = useRef(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    let scannerInstance: {
      stop: () => Promise<void>;
      clear: () => void;
    } | null = null;

    async function startCamera() {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (!active) return;

        const scanner = new Html5Qrcode("qr-camera-region");
        scannerInstance = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 240, height: 240 },
          },
          (decodedText) => {
            if (handledRef.current) return;
            handledRef.current = true;
            scanner
              .stop()
              .catch(() => undefined)
              .finally(() => {
                onDetected(decodedText);
                onClose();
              });
          },
          () => {
            // Frame tanpa QR diabaikan
          }
        );

        if (active) setStarting(false);
      } catch (err) {
        if (!active) return;
        setStarting(false);
        const msg = err instanceof Error ? err.message : "Kamera tidak dapat diakses.";
        setCamError(
          `Gagal membuka kamera (${msg}). Pastikan izin kamera di browser aktif dan situs dibuka melalui HTTPS.`
        );
      }
    }

    startCamera();

    return () => {
      active = false;
      if (scannerInstance) {
        scannerInstance
          .stop()
          .then(() => scannerInstance?.clear())
          .catch(() => undefined);
      }
    };
  }, [onDetected, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-cam-title"
    >
      <div className="w-full max-w-md rounded border border-[#d8d5cc] bg-white p-5">
        <div className="mb-3 flex items-center justify-between border-b border-[#ebe9e2] pb-3">
          <h2 id="qr-cam-title" className="text-base font-bold text-[#16191d]">
            Scan Barcode / QR dengan Kamera
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kamera scanner"
            className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#d8d5cc] text-[#4f5663] hover:bg-[#ebe9e2]"
          >
            ✕
          </button>
        </div>

        {starting && !camError && (
          <div className="mb-3 text-xs text-[#4f5663]">
            Membuka kamera perangkat...
          </div>
        )}

        {camError ? (
          <div className="rounded border border-[#fca5a5] bg-[#fee2e2] p-4 text-xs text-[#7f1d1d]">
            {camError}
          </div>
        ) : (
          <div
            id="qr-camera-region"
            className="overflow-hidden rounded border border-[#1c2229] bg-black"
          />
        )}

        <p className="mt-3 text-xs text-[#4f5663]">
          Arahkan kamera ke label QR Spare Part (dari Katalog Part) atau QR pada dokumen WO / PO.
        </p>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm font-medium text-[#16191d] hover:bg-[#ebe9e2]"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
