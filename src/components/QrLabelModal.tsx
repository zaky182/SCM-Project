"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";

interface QrLabelModalProps {
  partNumber: string;
  partName: string;
  binCode: string;
  onClose: () => void;
}

export function QrLabelModal({
  partNumber,
  partName,
  binCode,
  onClose,
}: QrLabelModalProps) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    QRCode.toDataURL(partNumber, { width: 220, margin: 1 })
      .then(setDataUrl)
      .catch(() => setDataUrl(""));
  }, [partNumber]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
    >
      <div className="w-full max-w-sm rounded border border-[#d8d5cc] bg-white p-5">
        <div className="mb-4 flex items-center justify-between border-b border-[#ebe9e2] pb-3">
          <h2 id="qr-modal-title" className="text-base font-semibold text-[#16191d]">
            Label QR Gudang
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog label QR"
            className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#d8d5cc] text-[#4f5663] hover:bg-[#f4f3ef]"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col items-center rounded border border-[#16191d] p-4 text-center">
          <div className="font-mono text-xs font-semibold text-[#4f5663]">
            BIN: {binCode || "-"}
          </div>
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`Kode QR untuk ${partNumber}`}
              width={180}
              height={180}
              className="my-2 h-[180px] w-[180px]"
            />
          ) : (
            <div className="my-2 flex h-[180px] w-[180px] items-center justify-center bg-[#f4f3ef] text-xs text-[#4f5663]">
              Membuat QR...
            </div>
          )}
          <div className="font-mono text-base font-bold text-[#16191d]">
            {partNumber}
          </div>
          <div className="mt-1 text-xs text-[#4f5663]">{partName}</div>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded border border-[#d8d5cc] px-4 text-sm font-medium text-[#16191d] hover:bg-[#f4f3ef]"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-11 rounded bg-[#d97706] px-4 text-sm font-semibold text-white hover:bg-[#b45309]"
          >
            Cetak Label
          </button>
        </div>
      </div>
    </div>
  );
}
