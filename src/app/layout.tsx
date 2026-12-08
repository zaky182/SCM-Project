import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "HML ERP | PT Harapan Mitra Lestari - Plant & SCM",
  description:
    "Sistem ERP operasional PT Harapan Mitra Lestari untuk integrasi Dept. Plant (Maintenance Alat Berat) dan Dept. SCM (Warehouse & Procurement Spare Part).",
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
