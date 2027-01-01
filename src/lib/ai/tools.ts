import "server-only";
import OpenAI from "openai";
import { Prisma, Role3H, ValidationStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type {
  CandidateMatchItem,
  LockTeamPayload,
  PortfolioLinkItem,
  SaveMilestonesPayload,
  ScheduleMentorshipPayload,
  SerializedApproval,
  SkillItem,
  ValidatedSkillsPayload,
} from "@/lib/ai/types";

// ─────────────────────── Helper Ekstraksi Skill ───────────────────────

function extractSkillsFromJson(raw: unknown): SkillItem[] {
  if (!raw || typeof raw !== "object") return [];
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.skills)) return [];
  return obj.skills
    .filter(
      (item): item is SkillItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>).name === "string" &&
        typeof (item as Record<string, unknown>).score === "number",
    )
    .map((item) => ({ name: item.name, score: Math.min(100, Math.max(0, Math.round(item.score))) }));
}

function getSnifoxClient(): { client: OpenAI; model: string } | null {
  const apiKey = process.env.SNIFOX_API_KEY?.trim();
  if (!apiKey || process.env.AGENT_FORCE_FALLBACK === "true") return null;
  const baseURL = process.env.SNIFOX_BASE_URL?.trim() || "https://api.snifoxai.com/v1";
  const model = process.env.SNIFOX_MODEL?.trim() || "gpt-4o-mini";
  return {
    client: new OpenAI({ apiKey, baseURL, timeout: 20_000 }),
    model,
  };
}

function deterministicPortfolioValidation(
  role3H: Role3H,
  portfolioLinks: PortfolioLinkItem[],
): ValidatedSkillsPayload {
  const text = portfolioLinks.map((l) => `${l.type} ${l.label} ${l.url}`.toLowerCase()).join(" ");
  const hasBonus = Math.min(10, portfolioLinks.length * 3);

  const presets: Record<Role3H, SkillItem[]> = {
    HACKER: [
      { name: "TypeScript & Full-Stack Web", score: 80 + hasBonus },
      { name: "System Architecture & API", score: 76 + hasBonus },
      { name: "Database Modeling (SQL)", score: 74 + hasBonus },
      { name: "Git & Engineering Workflow", score: 78 + hasBonus },
    ],
    HIPSTER: [
      { name: "Figma Prototyping", score: 82 + hasBonus },
      { name: "UX Research & Wireframing", score: 77 + hasBonus },
      { name: "Design System & UI Craft", score: 79 + hasBonus },
      { name: "Visual Storytelling", score: 74 + hasBonus },
    ],
    HUSTLER: [
      { name: "Business Model & Strategy", score: 81 + hasBonus },
      { name: "Market Research & Validation", score: 78 + hasBonus },
      { name: "Pitch Deck & Storytelling", score: 80 + hasBonus },
      { name: "Financial Projection", score: 72 + hasBonus },
    ],
  };

  const skills = presets[role3H].map((s) => ({ ...s, score: Math.min(96, s.score) }));

  if (text.includes("fintech") || text.includes("payment")) {
    skills.push({ name: "Fintech Domain Knowledge", score: 85 });
  } else if (text.includes("agri") || text.includes("iot")) {
    skills.push({ name: "AgriTech & Sustainability", score: 84 });
  } else if (text.includes("ai") || text.includes("ml") || text.includes("llm")) {
    skills.push({ name: "Applied AI / ML", score: 86 });
  }

  const sorted = [...skills].sort((a, b) => b.score - a.score);
  return {
    skills,
    summary: `Portofolio peran ${role3H} berhasil divalidasi berdasarkan ${portfolioLinks.length} tautan bukti karya.`,
    strengths: sorted.slice(0, 2).map((s) => s.name),
    gaps: sorted.slice(-1).map((s) => s.name),
    validatedBy: "deterministic-evaluator",
    model: "fallback-rule-engine",
  };
}

// ─────────────────────── Tool 1: validate_portfolio ───────────────────────

export async function toolValidatePortfolio(params: {
  userId: string;
  role3H: Role3H;
  portfolioLinks: PortfolioLinkItem[];
}): Promise<{
  userId: string;
  role3H: Role3H;
  skillScore: number;
  validationStatus: ValidationStatus;
  validatedSkills: ValidatedSkillsPayload;
}> {
  let validated: ValidatedSkillsPayload | null = null;
  const snifox = getSnifoxClient();

  if (snifox && params.portfolioLinks.length > 0) {
    try {
      const completion = await snifox.client.chat.completions.create({
        model: snifox.model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'Kamu adalah evaluator portofolio talenta 3H (HACKER, HIPSTER, HUSTLER). Balas HANYA JSON valid: {"skills":[{"name":string,"score":number(50-98)}],"summary":string,"strengths":[string],"gaps":[string]} dalam Bahasa Indonesia.',
          },
          {
            role: "user",
            content: JSON.stringify({
              role3H: params.role3H,
              portfolioLinks: params.portfolioLinks,
            }),
          },
        ],
      });

      const content = completion.choices[0]?.message?.content;
      if (content) {
        const parsed = JSON.parse(content) as Partial<ValidatedSkillsPayload>;
        const skills = extractSkillsFromJson(parsed);
        if (skills.length >= 2) {
          validated = {
            skills,
            summary:
              typeof parsed.summary === "string"
                ? parsed.summary
                : `Skill vector ${params.role3H} diekstrak oleh SnifoxAI.`,
            strengths: Array.isArray(parsed.strengths)
              ? parsed.strengths.filter((x): x is string => typeof x === "string").slice(0, 3)
              : skills.slice(0, 2).map((s) => s.name),
            gaps: Array.isArray(parsed.gaps)
              ? parsed.gaps.filter((x): x is string => typeof x === "string").slice(0, 2)
              : skills.slice(-1).map((s) => s.name),
            validatedBy: "snifox-ai",
            model: snifox.model,
          };
        }
      }
    } catch (err) {
      console.warn("[validate_portfolio] Fallback ke evaluator deterministik:", err);
    }
  }

  if (!validated) {
    validated = deterministicPortfolioValidation(params.role3H, params.portfolioLinks);
  }

  const avgScore =
    validated.skills.length > 0
      ? Math.round(validated.skills.reduce((sum, s) => sum + s.score, 0) / validated.skills.length)
      : 75;

  await prisma.studentProfile.upsert({
    where: { userId: params.userId },
    create: {
      userId: params.userId,
      role3h: params.role3H,
      portfolioLinks: params.portfolioLinks as unknown as Prisma.InputJsonValue,
      aiValidatedSkills: validated as unknown as Prisma.InputJsonValue,
      skillScore: avgScore,
      validationStatus: ValidationStatus.VALIDATED,
      validatedAt: new Date(),
    },
    update: {
      role3h: params.role3H,
      portfolioLinks: params.portfolioLinks as unknown as Prisma.InputJsonValue,
      aiValidatedSkills: validated as unknown as Prisma.InputJsonValue,
      skillScore: avgScore,
      validationStatus: ValidationStatus.VALIDATED,
      validatedAt: new Date(),
    },
  });

  await prisma.notification.create({
    data: {
      userId: params.userId,
      title: "Validasi Portofolio 3H Selesai",
      message: `Agen AI memvalidasi profil ${params.role3H} Anda dengan skor keahlian ${avgScore}/100.`,
      type: "AGENT",
      link: "/onboarding",
    },
  });

  return {
    userId: params.userId,
    role3H: params.role3H,
    skillScore: avgScore,
    validationStatus: ValidationStatus.VALIDATED,
    validatedSkills: validated,
  };
}

// ─────────────────────── Tool 2: search_3h_candidates ───────────────────────

function normalizeDomainKeywords(competitionType: string): string[] {
  const lower = competitionType.toLowerCase();
  const tokens = lower.split(/[\s,/-]+/).filter((t) => t.length >= 2);
  const aliases: Record<string, string[]> = {
    fintech: ["fintech", "keuangan", "finance", "payment", "credit", "umkm", "ekonomi"],
    agritech: ["agritech", "pertanian", "agri", "iot", "pangan", "tani", "smart"],
    healthtech: ["healthtech", "kesehatan", "health", "medis"],
    edtech: ["edtech", "pendidikan", "belajar", "literasi"],
    ai: ["ai", "ml", "machine", "data", "agent", "llm"],
    saas: ["saas", "cloud", "web", "startup", "bisnis"],
  };
  const set = new Set<string>(tokens);
  for (const [key, list] of Object.entries(aliases)) {
    if (list.some((word) => lower.includes(word))) {
      set.add(key);
      for (const word of list) set.add(word);
    }
  }
  return Array.from(set);
}

export async function toolSearch3HCandidates(params: {
  competitionType: string;
  requiredRoles?: Role3H[];
  minSkillScore?: number;
  excludeUserIds?: string[];
}): Promise<{
  competitionType: string;
  requiredRoles: Role3H[];
  totalFound: number;
  candidates: CandidateMatchItem[];
  recommendedTeam: CandidateMatchItem[];
}> {
  const requiredRoles: Role3H[] =
    params.requiredRoles && params.requiredRoles.length > 0
      ? params.requiredRoles
      : ["HACKER", "HIPSTER", "HUSTLER"];
  const minScore = params.minSkillScore ?? 60;
  const keywords = normalizeDomainKeywords(params.competitionType);

  const profiles = await prisma.studentProfile.findMany({
    where: {
      role3h: { in: requiredRoles },
      isAvailable: true,
      skillScore: { gte: minScore },
      ...(params.excludeUserIds?.length ? { userId: { notIn: params.excludeUserIds } } : {}),
    },
    include: { user: true },
    orderBy: { skillScore: "desc" },
  });

  const scored: CandidateMatchItem[] = profiles.map((p) => {
    const skills = extractSkillsFromJson(p.aiValidatedSkills);
    const interestHits = p.interests.filter((tag) =>
      keywords.some((kw) => tag.toLowerCase().includes(kw) || kw.includes(tag.toLowerCase())),
    );
    const skillText = `${p.headline ?? ""} ${skills.map((s) => s.name).join(" ")}`.toLowerCase();
    const skillHits = keywords.filter((kw) => kw.length >= 3 && skillText.includes(kw));

    const contentBonus = Math.min(18, interestHits.length * 8 + Math.min(2, skillHits.length) * 3);
    const validatedBonus = p.validationStatus === ValidationStatus.VALIDATED ? 4 : 0;
    const matchScore = Math.min(99, Math.round(p.skillScore * 0.82 + contentBonus + validatedBonus));

    const reasonParts: string[] = [];
    if (interestHits.length > 0) {
      reasonParts.push(`Minat relevan: ${interestHits.join(", ")}`);
    }
    const topSkill = [...skills].sort((a, b) => b.score - a.score)[0];
    if (topSkill) {
      reasonParts.push(`Unggul di ${topSkill.name} (${topSkill.score})`);
    }
    if (p.validationStatus === ValidationStatus.VALIDATED) {
      reasonParts.push("Portofolio tervalidasi AI");
    }

    return {
      userId: p.userId,
      fullName: p.user.fullName,
      email: p.user.email,
      major: p.user.major,
      university: p.user.university,
      role3h: p.role3h,
      headline: p.headline,
      skillScore: p.skillScore,
      matchScore,
      matchReason: reasonParts.join(" · ") || "Komposisi 3H seimbang",
      interests: p.interests,
      skills,
    };
  });

  scored.sort((a, b) => b.matchScore - a.matchScore);

  // Rule-Based Balancing: pilih 1 kandidat terbaik untuk tiap peran 3H yang diminta
  const recommendedTeam: CandidateMatchItem[] = [];
  for (const role of requiredRoles) {
    const best = scored.find((c) => c.role3h === role);
    if (best) recommendedTeam.push(best);
  }

  return {
    competitionType: params.competitionType,
    requiredRoles,
    totalFound: scored.length,
    candidates: scored.slice(0, 9),
    recommendedTeam,
  };
}

// ─────────────────────── Tool 3: find_available_mentors ───────────────────────

interface WeeklySlot {
  day: number; // ISO 1=Senin .. 7=Minggu
  start: string; // "HH:mm"
  end: string;
}

function computeOpenSlots(
  scheduleRaw: unknown,
  busyTimestamps: Date[],
  durationMinutes: number,
  horizonDays = 7,
): string[] {
  const schedule = (scheduleRaw ?? {}) as { weekly?: WeeklySlot[] };
  const weekly = Array.isArray(schedule.weekly) ? schedule.weekly : [];
  const slots: string[] = [];
  const now = new Date();

  for (let offset = 1; offset <= horizonDays; offset++) {
    const date = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
    // Konversi hari UTC ke WIB (+7) lalu ke ISO weekday (1=Senin .. 7=Minggu)
    const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000);
    const jsDay = wib.getUTCDay();
    const isoDay = jsDay === 0 ? 7 : jsDay;

    for (const w of weekly) {
      if (w.day !== isoDay) continue;
      const [hStr, mStr] = w.start.split(":");
      const hourWIB = Number(hStr);
      const minWIB = Number(mStr ?? "0");
      if (Number.isNaN(hourWIB)) continue;

      const candidate = new Date(
        Date.UTC(
          wib.getUTCFullYear(),
          wib.getUTCMonth(),
          wib.getUTCDate(),
          hourWIB - 7,
          minWIB,
          0,
          0,
        ),
      );

      const isConflict = busyTimestamps.some(
        (b) => Math.abs(b.getTime() - candidate.getTime()) < durationMinutes * 60_000,
      );
      if (!isConflict && candidate.getTime() > now.getTime() + 30 * 60_000) {
        slots.push(candidate.toISOString());
      }
    }
    if (slots.length >= 4) break;
  }

  return slots.slice(0, 4);
}

export async function toolFindAvailableMentors(params: {
  expertiseTags: string[];
  preferredDateRange?: string;
}) {
  const keywords = params.expertiseTags
    .flatMap((t) => t.toLowerCase().split(/[\s,/-]+/))
    .filter((t) => t.length >= 2);

  const mentors = await prisma.mentor.findMany({
    include: {
      user: true,
      sessions: {
        where: {
          status: { in: ["PENDING_APPROVAL", "SCHEDULED"] },
          scheduledAt: { gte: new Date() },
        },
        select: { scheduledAt: true },
      },
    },
  });

  const ranked = mentors
    .map((m) => {
      const tagMatches = m.expertiseTags.filter((tag) =>
        keywords.some((kw) => tag.toLowerCase().includes(kw) || kw.includes(tag.toLowerCase())),
      );
      const bioMatches = keywords.filter((kw) => m.bio.toLowerCase().includes(kw));
      const relevanceScore = Math.min(
        100,
        55 + tagMatches.length * 16 + Math.min(2, bioMatches.length) * 5 + Math.round(m.rating * 2),
      );
      const availableSlots = computeOpenSlots(
        m.availabilitySchedule,
        m.sessions.map((s) => s.scheduledAt),
        m.sessionDurationMinutes,
      );

      return {
        mentorId: m.id,
        userId: m.userId,
        fullName: m.user.fullName,
        title: m.title,
        organization: m.organization,
        bio: m.bio,
        expertiseTags: m.expertiseTags,
        rating: m.rating,
        sessionDurationMinutes: m.sessionDurationMinutes,
        relevanceScore,
        matchedTags: tagMatches,
        availableSlots,
      };
    })
    .sort((a, b) => b.relevanceScore - a.relevanceScore);

  return {
    queryTags: params.expertiseTags,
    preferredDateRange: params.preferredDateRange ?? "7 hari ke depan",
    totalFound: ranked.length,
    mentors: ranked.slice(0, 4),
  };
}

// ─────────────────────── Tool 4: propose_team_formation (HITL) ───────────────────────

function serializeApproval(a: {
  id: string;
  agentRunId: string;
  actionType: SerializedApproval["actionType"];
  title: string;
  payload: Prisma.JsonValue;
  status: SerializedApproval["status"];
  decidedById: string | null;
  decidedAt: Date | null;
  decisionNote: string | null;
  createdAt: Date;
}): SerializedApproval {
  return {
    id: a.id,
    agentRunId: a.agentRunId,
    actionType: a.actionType,
    title: a.title,
    payload: a.payload as Record<string, unknown>,
    status: a.status,
    decidedById: a.decidedById,
    decidedAt: a.decidedAt ? a.decidedAt.toISOString() : null,
    decisionNote: a.decisionNote,
    createdAt: a.createdAt.toISOString(),
  };
}

export async function toolProposeTeamFormation(params: {
  agentRunId: string;
  leaderId: string;
  teamName: string;
  competitionName: string;
  competitionCategory?: string;
  description?: string;
  memberUserIds: Array<{ userId: string; role3h: Role3H; matchScore?: number; matchReason?: string }>;
}): Promise<{ approval: SerializedApproval; status: "AWAITING_APPROVAL" }> {
  // Pastikan leader ikut masuk dalam daftar anggota tim
  const allUserIds = Array.from(
    new Set([params.leaderId, ...params.memberUserIds.map((m) => m.userId)]),
  );

  const users = await prisma.user.findMany({
    where: { id: { in: allUserIds } },
    include: { studentProfile: true },
  });
  const userMap = new Map(users.map((u) => [u.id, u]));

  const members: LockTeamPayload["members"] = [];
  for (const uid of allUserIds) {
    const u = userMap.get(uid);
    if (!u) continue;
    const hint = params.memberUserIds.find((m) => m.userId === uid);
    const role3h = hint?.role3h ?? u.studentProfile?.role3h ?? "HUSTLER";
    members.push({
      userId: u.id,
      fullName: u.fullName,
      university: u.university,
      major: u.major,
      role3h,
      matchScore:
        uid === params.leaderId
          ? (u.studentProfile?.skillScore ?? 85)
          : (hint?.matchScore ?? u.studentProfile?.skillScore ?? 82),
      matchReason:
        uid === params.leaderId
          ? "Inisiator & Ketua Tim"
          : (hint?.matchReason ?? "Rekomendasi Hybrid Smart Matchmaking 3H"),
      skills: extractSkillsFromJson(u.studentProfile?.aiValidatedSkills),
    });
  }

  const payload: LockTeamPayload = {
    teamName: params.teamName,
    competitionName: params.competitionName,
    competitionCategory: params.competitionCategory ?? "general",
    description:
      params.description ??
      `Tim 3H untuk ${params.competitionName} yang dibentuk melalui CoMatch Agentic Matchmaking.`,
    leaderId: params.leaderId,
    members,
  };

  const approval = await prisma.agentApproval.create({
    data: {
      agentRunId: params.agentRunId,
      actionType: "LOCK_TEAM",
      title: `Kunci Tim 3H: ${params.teamName} (${members.length} anggota)`,
      payload: payload as unknown as Prisma.InputJsonValue,
      status: "PENDING",
    },
  });

  return { approval: serializeApproval(approval), status: "AWAITING_APPROVAL" };
}

// ─────────────────────── Tool 5: propose_mentorship_session (HITL) ───────────────────────

export async function toolProposeMentorshipSession(params: {
  agentRunId: string;
  teamId?: string;
  teamName?: string;
  mentorId: string;
  topic: string;
  scheduledAt: string;
  agenda?: string;
}): Promise<{ approval: SerializedApproval; status: "AWAITING_APPROVAL" }> {
  const mentor = await prisma.mentor.findUnique({
    where: { id: params.mentorId },
    include: {
      user: true,
      sessions: {
        where: {
          status: { in: ["PENDING_APPROVAL", "SCHEDULED"] },
          scheduledAt: { gte: new Date() },
        },
        select: { scheduledAt: true },
      },
    },
  });
  if (!mentor) {
    throw new Error(`Mentor dengan ID ${params.mentorId} tidak ditemukan.`);
  }

  const openSlots = computeOpenSlots(
    mentor.availabilitySchedule,
    mentor.sessions.map((s) => s.scheduledAt),
    mentor.sessionDurationMinutes,
  );

  const parsedDate = new Date(params.scheduledAt);
  const validDate = Number.isNaN(parsedDate.getTime())
    ? openSlots[0]
      ? new Date(openSlots[0])
      : new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
    : parsedDate;

  const chosenIso = validDate.toISOString();
  const availableSlots = Array.from(new Set([chosenIso, ...openSlots])).slice(0, 5);

  const payload: ScheduleMentorshipPayload = {
    teamId: params.teamId,
    teamName: params.teamName ?? "Tim Kompetisi Baru",
    mentorId: mentor.id,
    mentorName: mentor.user.fullName,
    mentorTitle: mentor.title,
    mentorOrganization: mentor.organization,
    expertiseTags: mentor.expertiseTags,
    topic: params.topic,
    agenda:
      params.agenda ??
      "Validasi ide, pembagian peran 3H, review proposal, dan strategi pitching lomba.",
    scheduledAt: chosenIso,
    availableSlots,
    durationMinutes: mentor.sessionDurationMinutes,
  };

  const approval = await prisma.agentApproval.create({
    data: {
      agentRunId: params.agentRunId,
      actionType: "SCHEDULE_MENTORSHIP",
      title: `Ajukan Mentoring: ${mentor.user.fullName} — ${params.topic}`,
      payload: payload as unknown as Prisma.InputJsonValue,
      status: "PENDING",
    },
  });

  return { approval: serializeApproval(approval), status: "AWAITING_APPROVAL" };
}

// ─────────────────────── Tool 6: propose_competition_milestones (HITL) ───────────────────────

export async function toolProposeCompetitionMilestones(params: {
  agentRunId: string;
  teamId?: string;
  teamName?: string;
  competitionName: string;
  finalDeadline: string;
}): Promise<{ approval: SerializedApproval; status: "AWAITING_APPROVAL" }> {
  const now = new Date();
  let deadline = new Date(params.finalDeadline);
  if (Number.isNaN(deadline.getTime()) || deadline.getTime() <= now.getTime() + 3 * 86_400_000) {
    // Default 35 hari dari sekarang jika tanggal tidak valid / sudah lewat
    deadline = new Date(now.getTime() + 35 * 24 * 60 * 60 * 1000);
  }
  deadline.setUTCHours(16, 59, 0, 0); // 23:59 WIB

  const spanMs = Math.max(10 * 86_400_000, deadline.getTime() - now.getTime());
  const atFraction = (ratio: number) => {
    const d = new Date(now.getTime() + spanMs * ratio);
    d.setUTCHours(16, 59, 0, 0);
    return d.toISOString();
  };

  const milestones: SaveMilestonesPayload["milestones"] = [
    {
      title: "Registrasi Tim & Pemahaman Guidebook",
      description: "Finalisasi komposisi 3H, daftar ke portal panitia, dan bedah rubrik penilaian.",
      dueDate: atFraction(0.15),
      orderIndex: 0,
    },
    {
      title: "Pengumpulan Abstrak / Ringkasan Solusi",
      description: "Validasi problem statement, value proposition, dan arsitektur awal.",
      dueDate: atFraction(0.35),
      orderIndex: 1,
    },
    {
      title: "Draf Proposal Teknis & Prototipe MVP",
      description: "Hacker membangun MVP, Hipster merampungkan UI/UX Figma, Hustler menyusun model bisnis.",
      dueDate: atFraction(0.65),
      orderIndex: 2,
    },
    {
      title: "Review Mentor & Finalisasi Pitch Deck",
      description: "Simulasi pitching dengan mentor, perbaikan metrik bisnis, dan uji smoke test.",
      dueDate: atFraction(0.85),
      orderIndex: 3,
    },
    {
      title: `Final Submission — ${params.competitionName}`,
      description: "Unggah seluruh deliverables sebelum batas waktu penutupan lomba.",
      dueDate: deadline.toISOString(),
      orderIndex: 4,
    },
  ];

  const payload: SaveMilestonesPayload = {
    teamId: params.teamId,
    teamName: params.teamName ?? "Tim Kompetisi Baru",
    competitionName: params.competitionName,
    finalDeadline: deadline.toISOString(),
    milestones,
  };

  const approval = await prisma.agentApproval.create({
    data: {
      agentRunId: params.agentRunId,
      actionType: "SAVE_MILESTONES",
      title: `Simpan ${milestones.length} Milestone: ${params.competitionName}`,
      payload: payload as unknown as Prisma.InputJsonValue,
      status: "PENDING",
    },
  });

  return { approval: serializeApproval(approval), status: "AWAITING_APPROVAL" };
}
