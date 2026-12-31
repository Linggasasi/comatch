import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendReminderEmail } from "@/lib/email";

/**
 * Vercel Cron Job endpoint (`/api/cron/reminders`).
 * Memproses antrean `scheduled_reminders` yang jatuh tempo dengan jaminan idempotency.
 */
export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized cron invocation" }, { status: 401 });
    }
  }

  const now = new Date();
  const due = await prisma.scheduledReminder.findMany({
    where: { status: "PENDING", sendAt: { lte: now } },
    include: {
      user: true,
      session: { include: { team: true, mentor: { include: { user: true } } } },
      milestone: { include: { team: true } },
    },
    take: 50,
    orderBy: { sendAt: "asc" },
  });

  let sent = 0;
  let failed = 0;

  for (const r of due) {
    try {
      let subject = "Pengingat CoMatch";
      let bodyText = "Anda memiliki jadwal mendatang di CoMatch.";
      let link = "/dashboard";

      if (r.session) {
        const label =
          r.type === "SESSION_24H"
            ? "24 jam lagi"
            : r.type === "SESSION_1H"
              ? "1 jam lagi"
              : "10 menit lagi";
        subject = `[CoMatch] Pengingat Sesi Mentoring (${label}): ${r.session.topic}`;
        bodyText = `Sesi mentoring tim ${r.session.team.name} bersama ${r.session.mentor.user.fullName} dimulai ${label}. Ruang Jitsi: ${r.session.jitsiRoomUrl ?? "-"}`;
        link = r.userId === r.session.mentor.userId ? "/mentor" : "/mentoring";
      } else if (r.milestone) {
        subject = `[CoMatch] Tenggat Milestone H-24 Jam: ${r.milestone.title}`;
        bodyText = `Milestone "${r.milestone.title}" untuk ${r.milestone.competitionName} (Tim ${r.milestone.team.name}) jatuh tempo dalam 24 jam.`;
        link = "/milestones";
      }

      const emailRes = await sendReminderEmail({
        to: r.user.email,
        subject,
        bodyText,
        actionUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}${link}`,
      });

      await prisma.notification.create({
        data: {
          userId: r.userId,
          title: subject.replace(/^\[CoMatch\]\s*/, ""),
          message: bodyText,
          type: "REMINDER",
          link,
        },
      });

      await prisma.scheduledReminder.update({
        where: { id: r.id },
        data: {
          status: emailRes.ok ? "SENT" : "FAILED",
          attempts: { increment: 1 },
          sentAt: emailRes.ok ? new Date() : null,
          lastError: emailRes.error ?? null,
        },
      });

      if (emailRes.ok) sent++;
      else failed++;
    } catch (err) {
      failed++;
      await prisma.scheduledReminder.update({
        where: { id: r.id },
        data: {
          status: "FAILED",
          attempts: { increment: 1 },
          lastError: err instanceof Error ? err.message : "Unknown error",
        },
      });
    }
  }

  return NextResponse.json({
    ok: true,
    processed: due.length,
    sent,
    failed,
    timestamp: now.toISOString(),
  });
}
