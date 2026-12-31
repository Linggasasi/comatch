import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireSession } from "@/lib/auth";
import { toolFindAvailableMentors } from "@/lib/ai/tools";

export async function GET(req: Request) {
  try {
    await requireSession();
    const { searchParams } = new URL(req.url);
    const tag = searchParams.get("tag")?.trim();

    if (tag) {
      const res = await toolFindAvailableMentors({ expertiseTags: [tag] });
      return NextResponse.json({ mentors: res.mentors });
    }

    const mentors = await prisma.mentor.findMany({
      include: {
        user: {
          select: { id: true, fullName: true, email: true, avatarUrl: true },
        },
        _count: { select: { sessions: true } },
      },
      orderBy: { rating: "desc" },
    });

    // Hitung slot tersedia pakai helper tool
    const enriched = await toolFindAvailableMentors({ expertiseTags: [] });
    const slotMap = new Map(enriched.mentors.map((m) => [m.mentorId, m.availableSlots]));

    return NextResponse.json({
      mentors: mentors.map((m) => ({
        mentorId: m.id,
        userId: m.userId,
        fullName: m.user.fullName,
        email: m.user.email,
        avatarUrl: m.user.avatarUrl,
        title: m.title,
        organization: m.organization,
        bio: m.bio,
        expertiseTags: m.expertiseTags,
        rating: m.rating,
        sessionDurationMinutes: m.sessionDurationMinutes,
        availabilitySchedule: m.availabilitySchedule,
        sessionCount: m._count.sessions,
        availableSlots: slotMap.get(m.id) ?? [],
      })),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat direktori mentor." }, { status: 500 });
  }
}
