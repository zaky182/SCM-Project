import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "PlantSCM ERP | Maintenance Alat Berat & Gudang Spare Part",
  description:
    "Sistem ERP operasional Single-Site untuk integrasi Dept. Plant (Work Order, Unit HM/KM) dan Dept. SCM (Warehouse, Reservasi, GR/GI, Kartu Stok).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen overflow-x-hidden bg-[#f4f3ef] text-[#16191d]">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
