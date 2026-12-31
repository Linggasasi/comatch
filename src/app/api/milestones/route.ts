import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AuthError, requireSession } from "@/lib/auth";

const createSchema = z.object({
  teamId: z.string().min(1),
  competitionName: z.string().min(2).max(160),
  title: z.string().min(2).max(160),
  description: z.string().max(600).optional(),
  dueDate: z.string().min(8),
});

export async function GET() {
  try {
    const session = await requireSession();
    const milestones = await prisma.competitionMilestone.findMany({
      where:
        session.role === "MENTOR"
          ? { status: { not: "DRAFT" } }
          : {
              status: { not: "DRAFT" },
              team: {
                OR: [
                  { leaderId: session.sub },
                  { members: { some: { userId: session.sub } } },
                ],
              },
            },
      include: { team: { select: { id: true, name: true, competitionName: true } } },
      orderBy: [{ dueDate: "asc" }, { orderIndex: "asc" }],
    });
    return NextResponse.json({ milestones });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat milestone." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await requireSession();
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data milestone tidak valid." },
        { status: 400 },
      );
    }

    const milestone = await prisma.competitionMilestone.create({
      data: {
        teamId: parsed.data.teamId,
        competitionName: parsed.data.competitionName.trim(),
        title: parsed.data.title.trim(),
        description: parsed.data.description?.trim() || null,
        dueDate: new Date(parsed.data.dueDate),
        status: "TODO",
      },
      include: { team: { select: { id: true, name: true, competitionName: true } } },
    });

    return NextResponse.json({ milestone }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal membuat milestone." }, { status: 500 });
  }
}
