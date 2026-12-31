import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireSession } from "@/lib/auth";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const run = await prisma.agentRun.findFirst({
      where: { id, userId: session.sub },
      include: { approvals: { orderBy: { createdAt: "asc" } } },
    });

    if (!run) {
      return NextResponse.json({ error: "Agent run tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ run });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat detail agent run." }, { status: 500 });
  }
}
