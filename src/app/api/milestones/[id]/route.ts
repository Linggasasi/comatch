import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AuthError, requireSession } from "@/lib/auth";

const patchSchema = z.object({
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireSession();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Status milestone tidak valid." }, { status: 400 });
    }

    const milestone = await prisma.competitionMilestone.update({
      where: { id },
      data: { status: parsed.data.status },
      include: { team: { select: { id: true, name: true, competitionName: true } } },
    });

    return NextResponse.json({ milestone });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui milestone." }, { status: 500 });
  }
}
