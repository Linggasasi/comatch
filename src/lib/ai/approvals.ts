import "server-only";
import { Prisma, type ApprovalStatus, type ReminderType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { generateJitsiRoomUrl } from "@/lib/jitsi";
import { sendSessionScheduledEmail } from "@/lib/email";
import type {
  LockTeamPayload,
  SaveMilestonesPayload,
  ScheduleMentorshipPayload,
} from "@/lib/ai/types";

/**
 * Buat 3 pengingat sesi idempotent (H-24j, H-1j, H-10m) untuk setiap peserta.
 */
async function enqueueSessionReminders(params: {
  sessionId: string;
  scheduledAt: Date;
  recipientUserIds: string[];
}) {
  const now = Date.now();
  const offsets: Array<{ type: ReminderType; msBefore: number }> = [
    { type: "SESSION_24H", msBefore: 24 * 60 * 60 * 1000 },
    { type: "SESSION_1H", msBefore: 60 * 60 * 1000 },
    { type: "SESSION_10M", msBefore: 10 * 60 * 1000 },
  ];

  const rows: Prisma.ScheduledReminderCreateManyInput[] = [];
  for (const userId of params.recipientUserIds) {
    for (const o of offsets) {
      const sendAt = new Date(params.scheduledAt.getTime() - o.msBefore);
      if (sendAt.getTime() <= now - 5 * 60_000) continue; // sudah lewat
      rows.push({
        idempotencyKey: `session:${params.sessionId}:${o.type}:${userId}`,
        type: o.type,
        userId,
        sessionId: params.sessionId,
        sendAt,
        status: "PENDING",
      });
    }
  }

  if (rows.length > 0) {
    await prisma.scheduledReminder.createMany({ data: rows, skipDuplicates: true });
  }
}

export interface ApprovalOverrides {
  teamName?: string;
  competitionName?: string;
  topic?: string;
  agenda?: string;
  scheduledAt?: string;
  milestones?: Array<{
    title: string;
    description: string;
    dueDate: string;
    orderIndex: number;
  }>;
}

/**
 * Eksekusi keputusan HITL Approval Gate pada `agent_approvals`.
 * Hanya di sini aksi permanen (lock team, ajukan sesi mentor, simpan milestone) dilakukan!
 * Mendukung kustomisasi manusia (`overrides`) sebelum persetujuan dieksekusi.
 */
export async function decideApproval(params: {
  approvalId: string;
  decision: "APPROVED" | "REJECTED";
  decidedByUserId: string;
  note?: string;
  overrides?: ApprovalOverrides;
}) {
  const approval = await prisma.agentApproval.findUnique({
    where: { id: params.approvalId },
    include: { agentRun: true },
  });

  if (!approval) {
    throw new Error("Approval tidak ditemukan.");
  }
  if (approval.status !== "PENDING") {
    throw new Error(`Approval ini sudah diproses dengan status ${approval.status}.`);
  }

  let createdResource: Record<string, unknown> | null = null;
  let finalPayload: unknown = approval.payload;

  if (params.decision === "APPROVED") {
    if (approval.actionType === "LOCK_TEAM") {
      const basePayload = approval.payload as unknown as LockTeamPayload;
      const payload: LockTeamPayload = {
        ...basePayload,
        teamName: params.overrides?.teamName?.trim() || basePayload.teamName,
        competitionName:
          params.overrides?.competitionName?.trim() || basePayload.competitionName,
      };
      finalPayload = payload;
      const team = await prisma.team.create({
        data: {
          name: payload.teamName,
          competitionName: payload.competitionName,
          competitionCategory: payload.competitionCategory,
          description: payload.description,
          status: "LOCKED",
          leaderId: payload.leaderId || params.decidedByUserId,
          agentRunId: approval.agentRunId,
          members: {
            create: payload.members.map((m) => ({
              userId: m.userId,
              assignedRole3h: m.role3h,
              memberStatus: m.userId === payload.leaderId ? "ACCEPTED" : "INVITED",
              matchScore: m.matchScore,
              matchReason: m.matchReason,
            })),
          },
        },
        include: { members: { include: { user: true } } },
      });

      // Tautkan teamId baru ke approval lain yang masih PENDING dalam AgentRun yang sama
      const siblingApprovals = await prisma.agentApproval.findMany({
        where: {
          agentRunId: approval.agentRunId,
          status: "PENDING",
          id: { not: approval.id },
          actionType: { in: ["SCHEDULE_MENTORSHIP", "SAVE_MILESTONES"] },
        },
      });
      for (const sib of siblingApprovals) {
        const sibPayload = (sib.payload ?? {}) as Record<string, unknown>;
        if (!sibPayload.teamId) {
          await prisma.agentApproval.update({
            where: { id: sib.id },
            data: {
              payload: { ...sibPayload, teamId: team.id, teamName: team.name } as Prisma.InputJsonValue,
            },
          });
        }
      }

      // Kirim notifikasi ke seluruh anggota tim
      await prisma.notification.createMany({
        data: payload.members.map((m) => ({
          userId: m.userId,
          title:
            m.userId === payload.leaderId
              ? `Tim "${team.name}" berhasil dikunci`
              : `Undangan Tim 3H: ${team.name}`,
          message:
            m.userId === payload.leaderId
              ? `Undangan telah dikirim ke ${payload.members.length - 1} rekan 3H untuk ${team.competitionName}.`
              : `Anda diundang sebagai ${m.role3h} di tim "${team.name}" untuk ${team.competitionName}.`,
          type: "TEAM_INVITE",
          link: "/dashboard",
        })),
      });

      createdResource = { type: "team", id: team.id, name: team.name };
    } else if (approval.actionType === "SCHEDULE_MENTORSHIP") {
      const basePayload = approval.payload as unknown as ScheduleMentorshipPayload;
      const payload: ScheduleMentorshipPayload = {
        ...basePayload,
        topic: params.overrides?.topic?.trim() || basePayload.topic,
        agenda: params.overrides?.agenda?.trim() || basePayload.agenda,
        scheduledAt:
          params.overrides?.scheduledAt && !Number.isNaN(new Date(params.overrides.scheduledAt).getTime())
            ? new Date(params.overrides.scheduledAt).toISOString()
            : basePayload.scheduledAt,
      };
      finalPayload = payload;

      // Cari teamId: dari payload → tim milik agentRun → tim terbaru milik user
      let teamId = payload.teamId;
      if (!teamId) {
        const runTeam = await prisma.team.findFirst({
          where: { agentRunId: approval.agentRunId },
          orderBy: { createdAt: "desc" },
        });
        teamId = runTeam?.id;
      }
      if (!teamId) {
        const userTeam = await prisma.team.findFirst({
          where: {
            OR: [
              { leaderId: params.decidedByUserId },
              { members: { some: { userId: params.decidedByUserId } } },
            ],
          },
          orderBy: { createdAt: "desc" },
        });
        teamId = userTeam?.id;
      }
      if (!teamId) {
        const autoTeam = await prisma.team.create({
          data: {
            name: payload.teamName || "Tim Kompetisi CoMatch",
            competitionName: payload.topic,
            status: "ACTIVE",
            leaderId: params.decidedByUserId,
            agentRunId: approval.agentRunId,
            members: {
              create: [{ userId: params.decidedByUserId, assignedRole3h: "HUSTLER", memberStatus: "ACCEPTED" }],
            },
          },
        });
        teamId = autoTeam.id;
      }

      const session = await prisma.mentorshipSession.create({
        data: {
          teamId,
          mentorId: payload.mentorId,
          requestedById: params.decidedByUserId,
          agentRunId: approval.agentRunId,
          topic: payload.topic,
          agenda: payload.agenda,
          scheduledAt: new Date(payload.scheduledAt),
          durationMinutes: payload.durationMinutes || 60,
          status: "PENDING_APPROVAL", // Menunggu konfirmasi Mentor (HITL #2) untuk generate Jitsi
        },
        include: { mentor: { include: { user: true } }, team: true },
      });

      await prisma.notification.createMany({
        data: [
          {
            userId: session.mentor.userId,
            title: "Permintaan Sesi Mentoring Baru",
            message: `Tim ${session.team.name} mengajukan sesi "${session.topic}". Setujui di halaman Mentor untuk membuat ruang Jitsi Meet.`,
            type: "SESSION",
            link: "/mentor",
          },
          {
            userId: params.decidedByUserId,
            title: "Permintaan Mentoring Terkirim",
            message: `Menunggu persetujuan ${session.mentor.user.fullName}. Tautan Jitsi Meet akan otomatis dibuat setelah mentor menyetujui.`,
            type: "SESSION",
            link: "/mentoring",
          },
        ],
      });

      createdResource = {
        type: "mentorship_session",
        id: session.id,
        status: session.status,
        mentorName: session.mentor.user.fullName,
      };
    } else if (approval.actionType === "SAVE_MILESTONES") {
      const basePayload = approval.payload as unknown as SaveMilestonesPayload;
      const payload: SaveMilestonesPayload = {
        ...basePayload,
        competitionName:
          params.overrides?.competitionName?.trim() || basePayload.competitionName,
        milestones:
          params.overrides?.milestones && params.overrides.milestones.length > 0
            ? params.overrides.milestones.map((m, idx) => ({
                title: m.title.trim() || basePayload.milestones[idx]?.title || `Tahap ${idx + 1}`,
                description: m.description.trim(),
                dueDate: !Number.isNaN(new Date(m.dueDate).getTime())
                  ? new Date(m.dueDate).toISOString()
                  : (basePayload.milestones[idx]?.dueDate ?? new Date().toISOString()),
                orderIndex: idx,
              }))
            : basePayload.milestones,
      };
      finalPayload = payload;

      let teamId = payload.teamId;
      if (!teamId) {
        const runTeam = await prisma.team.findFirst({
          where: { agentRunId: approval.agentRunId },
          orderBy: { createdAt: "desc" },
        });
        teamId = runTeam?.id;
      }
      if (!teamId) {
        const userTeam = await prisma.team.findFirst({
          where: {
            OR: [
              { leaderId: params.decidedByUserId },
              { members: { some: { userId: params.decidedByUserId } } },
            ],
          },
          orderBy: { createdAt: "desc" },
        });
        teamId = userTeam?.id;
      }
      if (!teamId) {
        const autoTeam = await prisma.team.create({
          data: {
            name: payload.teamName || `Tim ${payload.competitionName}`,
            competitionName: payload.competitionName,
            status: "ACTIVE",
            leaderId: params.decidedByUserId,
            agentRunId: approval.agentRunId,
            members: {
              create: [{ userId: params.decidedByUserId, assignedRole3h: "HUSTLER", memberStatus: "ACCEPTED" }],
            },
          },
        });
        teamId = autoTeam.id;
      }

      const createdMilestones = await Promise.all(
        payload.milestones.map((m, idx) =>
          prisma.competitionMilestone.create({
            data: {
              teamId,
              agentRunId: approval.agentRunId,
              competitionName: payload.competitionName,
              title: m.title,
              description: m.description,
              dueDate: new Date(m.dueDate),
              status: "TODO",
              orderIndex: m.orderIndex ?? idx,
            },
          }),
        ),
      );

      // Jadwalkan pengingat H-24 jam untuk setiap milestone
      const teamMembers = await prisma.teamMember.findMany({
        where: { teamId },
        select: { userId: true },
      });
      const memberIds = Array.from(new Set([params.decidedByUserId, ...teamMembers.map((t) => t.userId)]));

      const reminderRows: Prisma.ScheduledReminderCreateManyInput[] = [];
      for (const ms of createdMilestones) {
        const sendAt = new Date(ms.dueDate.getTime() - 24 * 60 * 60 * 1000);
        if (sendAt.getTime() <= Date.now()) continue;
        for (const uid of memberIds) {
          reminderRows.push({
            idempotencyKey: `milestone:${ms.id}:MILESTONE_24H:${uid}`,
            type: "MILESTONE_24H",
            userId: uid,
            milestoneId: ms.id,
            sendAt,
            status: "PENDING",
          });
        }
      }
      if (reminderRows.length > 0) {
        await prisma.scheduledReminder.createMany({ data: reminderRows, skipDuplicates: true });
      }

      await prisma.notification.createMany({
        data: memberIds.map((uid) => ({
          userId: uid,
          title: `${createdMilestones.length} Milestone Lomba Disimpan`,
          message: `Timeline untuk "${payload.competitionName}" kini aktif di Milestone Tracker beserta pengingat otomatis.`,
          type: "MILESTONE",
          link: "/milestones",
        })),
      });

      createdResource = {
        type: "milestones",
        count: createdMilestones.length,
        teamId,
      };
    }
  }

  const updated = await prisma.agentApproval.update({
    where: { id: approval.id },
    data: {
      status: params.decision as ApprovalStatus,
      payload: finalPayload as Prisma.InputJsonValue,
      decidedById: params.decidedByUserId,
      decidedAt: new Date(),
      decisionNote: params.note,
    },
  });

  // Perbarui status AgentRun bila semua approval sudah diputuskan
  const allApprovals = await prisma.agentApproval.findMany({
    where: { agentRunId: approval.agentRunId },
  });
  const hasPending = allApprovals.some((a) => a.status === "PENDING");
  if (!hasPending) {
    const anyApproved = allApprovals.some((a) => a.status === "APPROVED");
    await prisma.agentRun.update({
      where: { id: approval.agentRunId },
      data: { status: anyApproved ? "COMPLETED" : "REJECTED" },
    });
  }

  return { approval: updated, createdResource };
}

/**
 * HITL Mentor Approval:
 * Saat mentor menekan Approve pada sesi `PENDING_APPROVAL`, backend otomatis:
 * 1. Mengubah status menjadi `SCHEDULED`
 * 2. Generate URL Jitsi Meet unik: `https://meet.jit.si/CoMatch-{sessionId}-{shortToken}`
 * 3. Menjadwalkan 3 pengingat idempotent (H-24j, H-1j, H-10m)
 * 4. Mengirim email + lampiran `.ics` via Resend & notifikasi dasbor
 */
export async function decideMentorSession(params: {
  sessionId: string;
  decision: "APPROVE" | "REJECT";
  mentorUserId: string;
  mentorNote?: string;
}) {
  const session = await prisma.mentorshipSession.findUnique({
    where: { id: params.sessionId },
    include: {
      mentor: { include: { user: true } },
      team: { include: { members: { include: { user: true } } } },
    },
  });

  if (!session) throw new Error("Sesi mentoring tidak ditemukan.");
  if (session.mentor.userId !== params.mentorUserId) {
    throw new Error("Hanya mentor yang bersangkutan yang dapat menyetujui sesi ini.");
  }
  if (session.status !== "PENDING_APPROVAL") {
    throw new Error(`Sesi sudah berstatus ${session.status}.`);
  }

  const memberUsers = session.team.members.map((m) => m.user);
  const recipientUserIds = Array.from(
    new Set([session.mentor.userId, ...memberUsers.map((u) => u.id)]),
  );

  if (params.decision === "REJECT") {
    const updated = await prisma.mentorshipSession.update({
      where: { id: session.id },
      data: { status: "CANCELLED", mentorNote: params.mentorNote },
    });

    await prisma.notification.createMany({
      data: memberUsers.map((u) => ({
        userId: u.id,
        title: "Permintaan Sesi Ditolak Mentor",
        message: `${session.mentor.user.fullName} menolak sesi "${session.topic}".${params.mentorNote ? ` Catatan: ${params.mentorNote}` : ""}`,
        type: "SESSION",
        link: "/mentoring",
      })),
    });

    return { session: updated, emailResult: null };
  }

  const jitsiRoomUrl = generateJitsiRoomUrl(session.id);

  const updated = await prisma.mentorshipSession.update({
    where: { id: session.id },
    data: {
      status: "SCHEDULED",
      jitsiRoomUrl,
      mentorNote: params.mentorNote,
    },
    include: {
      mentor: { include: { user: true } },
      team: true,
      materials: true,
    },
  });

  await enqueueSessionReminders({
    sessionId: session.id,
    scheduledAt: session.scheduledAt,
    recipientUserIds,
  });

  const emailResult = await sendSessionScheduledEmail({
    to: [session.mentor.user.email, ...memberUsers.map((u) => u.email)],
    sessionId: session.id,
    topic: session.topic,
    teamName: session.team.name,
    mentorName: session.mentor.user.fullName,
    scheduledAt: session.scheduledAt,
    durationMinutes: session.durationMinutes,
    jitsiRoomUrl,
  });

  await prisma.notification.createMany({
    data: recipientUserIds.map((uid) => ({
      userId: uid,
      title: "Sesi Mentoring Disetujui + Ruang Jitsi Siap",
      message: `Sesi "${session.topic}" bersama ${session.mentor.user.fullName} terjadwal. Tautan Jitsi Meet & pengingat H-24j/H-1j/H-10m aktif.`,
      type: "SESSION",
      link: uid === session.mentor.userId ? "/mentor" : "/mentoring",
    })),
  });

  return { session: updated, emailResult };
}
