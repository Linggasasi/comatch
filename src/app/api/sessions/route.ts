import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AuthError, requireSession } from "@/lib/auth";

const createSchema = z.object({
  teamId: z.string().min(1),
  mentorId: z.string().min(1),
  topic: z.string().min(3).max(200),
  agenda: z.string().max(1000).optional(),
  scheduledAt: z.string().min(10),
});

export async function GET() {
  try {
    const session = await requireSession();

    const where =
      session.role === "MENTOR"
        ? { mentor: { userId: session.sub } }
        : {
            OR: [
              { requestedById: session.sub },
              { team: { leaderId: session.sub } },
              { team: { members: { some: { userId: session.sub } } } },
            ],
          };

    const sessions = await prisma.mentorshipSession.findMany({
      where,
      include: {
        team: {
          include: {
            members: {
              include: { user: { select: { id: true, fullName: true } } },
            },
          },
        },
        mentor: {
          include: {
            user: { select: { id: true, fullName: true, email: true, avatarUrl: true } },
          },
        },
        materials: { orderBy: { uploadedAt: "desc" } },
        reminders: {
          where: { userId: session.sub },
          orderBy: { sendAt: "asc" },
          select: {
            id: true,
            type: true,
            sendAt: true,
            status: true,
            sentAt: true,
            idempotencyKey: true,
          },
        },
      },
      orderBy: { scheduledAt: "asc" },
    });

    return NextResponse.json({ sessions });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat daftar sesi." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data sesi tidak valid." },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const mentor = await prisma.mentor.findUnique({
      where: { id: d.mentorId },
      include: { user: true },
    });
    if (!mentor) {
      return NextResponse.json({ error: "Mentor tidak ditemukan." }, { status: 404 });
    }

    const created = await prisma.mentorshipSession.create({
      data: {
        teamId: d.teamId,
        mentorId: d.mentorId,
        requestedById: session.sub,
        topic: d.topic.trim(),
        agenda: d.agenda?.trim() || null,
        scheduledAt: new Date(d.scheduledAt),
        durationMinutes: mentor.sessionDurationMinutes,
        status: "PENDING_APPROVAL",
      },
      include: { team: true, mentor: { include: { user: true } } },
    });

    await prisma.notification.create({
      data: {
        userId: mentor.userId,
        title: "Permintaan Sesi Mentoring Baru",
        message: `Tim ${created.team.name} mengajukan sesi "${created.topic}".`,
        type: "SESSION",
        link: "/mentor",
      },
    });

    return NextResponse.json({ session: created }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[api/sessions POST]", err);
    return NextResponse.json({ error: "Gagal mengajukan sesi." }, { status: 500 });
  }
}
