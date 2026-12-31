import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AuthError, requireSession } from "@/lib/auth";

const schema = z.object({
  title: z.string().min(2, "Judul materi wajib diisi.").max(160),
  fileUrl: z.string().url("URL materi harus valid (http/https)."),
  description: z.string().max(500).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireSession(["MENTOR", "ADMIN"]);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data materi tidak valid." },
        { status: 400 },
      );
    }

    const ms = await prisma.mentorshipSession.findUnique({
      where: { id },
      include: { mentor: true, team: { include: { members: true } } },
    });
    if (!ms) {
      return NextResponse.json({ error: "Sesi tidak ditemukan." }, { status: 404 });
    }
    if (ms.mentor.userId !== auth.sub && auth.role !== "ADMIN") {
      return NextResponse.json({ error: "Hanya mentor sesi yang dapat mengunggah materi." }, { status: 403 });
    }

    const material = await prisma.sessionMaterial.create({
      data: {
        sessionId: ms.id,
        title: parsed.data.title.trim(),
        fileUrl: parsed.data.fileUrl.trim(),
        description: parsed.data.description?.trim() || null,
      },
    });

    await prisma.notification.createMany({
      data: ms.team.members.map((m) => ({
        userId: m.userId,
        title: "Materi Mentoring Baru Tersedia",
        message: `Mentor mengunggah "${material.title}" pada sesi "${ms.topic}".`,
        type: "SESSION",
        link: "/mentoring",
      })),
    });

    return NextResponse.json({ material }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal mengunggah materi." }, { status: 500 });
  }
}
