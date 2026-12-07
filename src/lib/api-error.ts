import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";

export function handleApiError(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Validasi input gagal.",
        details: error.errors.map((e) => `${e.path.join(".")}: ${e.message}`),
      },
      { status: 400 }
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "Data duplikat: kode atau nomor dokumen sudah terdaftar." },
        { status: 409 }
      );
    }
    if (error.code === "P2025") {
      return NextResponse.json(
        { error: "Data yang dicari tidak ditemukan." },
        { status: 404 }
      );
    }
  }

  if (error instanceof Prisma.PrismaClientInitializationError) {
    return NextResponse.json(
      {
        error:
          "Koneksi ke PostgreSQL belum tersedia. Pastikan DATABASE_URL sudah diatur dan database berjalan.",
      },
      { status: 503 }
    );
  }

  if (error instanceof Error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ error: "Terjadi kesalahan internal server." }, { status: 500 });
}
