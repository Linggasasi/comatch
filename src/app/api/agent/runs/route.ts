import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireSession } from "@/lib/auth";

export async function GET() {
  try {
    const session = await requireSession();
    const runs = await prisma.agentRun.findMany({
      where: { userId: session.sub },
      include: { approvals: { orderBy: { createdAt: "asc" } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
    return NextResponse.json({ runs });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat riwayat agen." }, { status: 500 });
  }
}
