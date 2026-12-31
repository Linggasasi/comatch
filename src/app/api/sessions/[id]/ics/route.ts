import { prisma } from "@/lib/prisma";
import { AuthError, requireSession } from "@/lib/auth";
import { generateIcsContent } from "@/lib/ics";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireSession();
    const { id } = await context.params;
    const ms = await prisma.mentorshipSession.findUnique({
      where: { id },
      include: { mentor: { include: { user: true } }, team: true },
    });

    if (!ms || !ms.jitsiRoomUrl) {
      return Response.json(
        { error: "File kalender hanya tersedia untuk sesi yang sudah disetujui." },
        { status: 404 },
      );
    }

    const ics = generateIcsContent({
      uid: `comatch-session-${ms.id}`,
      title: `[CoMatch] Mentoring: ${ms.topic}`,
      description: `Sesi mentoring tim ${ms.team.name} bersama ${ms.mentor.user.fullName}.\nLink Jitsi Meet: ${ms.jitsiRoomUrl}`,
      location: ms.jitsiRoomUrl,
      startAt: ms.scheduledAt,
      durationMinutes: ms.durationMinutes,
      organizerName: ms.mentor.user.fullName,
      organizerEmail: ms.mentor.user.email,
    });

    return new Response(ics, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="comatch-session-${ms.id}.ics"`,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return Response.json({ error: err.message }, { status: err.status });
    }
    return Response.json({ error: "Gagal membuat file .ics." }, { status: 500 });
  }
}
