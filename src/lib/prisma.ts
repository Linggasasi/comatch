import { PrismaClient } from "@prisma/client";

/**
 * Singleton PrismaClient — mencegah kebocoran koneksi saat hot-reload (dev)
 * dan menjaga jumlah koneksi tetap rendah di runtime serverless Vercel.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
