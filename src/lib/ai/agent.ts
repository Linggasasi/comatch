import "server-only";
import OpenAI from "openai";
import type { ChatCompletionMessageParam, ChatCompletionTool } from "openai/resources/chat/completions";
import { Prisma, type Role3H } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  toolFindAvailableMentors,
  toolProposeCompetitionMilestones,
  toolProposeMentorshipSession,
  toolProposeTeamFormation,
  toolSearch3HCandidates,
  toolValidatePortfolio,
} from "@/lib/ai/tools";
import type {
  AgentStreamEvent,
  PlanStep,
  PortfolioLinkItem,
  SerializedApproval,
  ToolLogEntry,
} from "@/lib/ai/types";

const AGENT_TOOLS: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "validate_portfolio",
      description:
        "Mengekstrak & memvalidasi skill vector peran 3H (HACKER, HIPSTER, HUSTLER) dari tautan portofolio pengguna saat ini di PostgreSQL.",
      parameters: {
        type: "object",
        properties: {
          role3H: {
            type: "string",
            enum: ["HACKER", "HIPSTER", "HUSTLER"],
            description: "Peran 3H pengguna (opsional, default dari profil pengguna).",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_3h_candidates",
      description:
        "Kueri database PostgreSQL untuk mencari kandidat mahasiswa 3H (HACKER, HIPSTER, HUSTLER) yang cocok untuk suatu kategori lomba.",
      parameters: {
        type: "object",
        properties: {
          competitionType: {
            type: "string",
            description: "Kategori/topik lomba, misal 'fintech', 'agritech', 'ai', 'edtech'.",
          },
          requiredRoles: {
            type: "array",
            items: { type: "string", enum: ["HACKER", "HIPSTER", "HUSTLER"] },
            description: "Peran 3H yang dicari (selain peran user saat ini).",
          },
          minSkillScore: {
            type: "number",
            description: "Skor keahlian minimum (0-100), default 60.",
          },
        },
        required: ["competitionType"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_team_formation",
      description:
        "Membuat draf pembentukan tim 3H berstatus AWAITING_APPROVAL di Approval Gate. JANGAN mengunci tim secara langsung.",
      parameters: {
        type: "object",
        properties: {
          teamName: { type: "string" },
          competitionName: { type: "string" },
          competitionCategory: { type: "string" },
          description: { type: "string" },
          memberUserIds: {
            type: "array",
            items: {
              type: "object",
              properties: {
                userId: { type: "string" },
                role3h: { type: "string", enum: ["HACKER", "HIPSTER", "HUSTLER"] },
                matchScore: { type: "number" },
                matchReason: { type: "string" },
              },
              required: ["userId", "role3h"],
            },
          },
        },
        required: ["teamName", "competitionName", "memberUserIds"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "find_available_mentors",
      description:
        "Kueri tabel mentors dan mentorship_sessions untuk mencari mentor yang relevan beserta slot kosong nyata.",
      parameters: {
        type: "object",
        properties: {
          expertiseTags: {
            type: "array",
            items: { type: "string" },
            description: "Tag keahlian, misal ['bisnis', 'fintech', 'pitching'].",
          },
          preferredDateRange: { type: "string" },
        },
        required: ["expertiseTags"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_mentorship_session",
      description:
        "Membuat draf jadwal sesi mentoring berstatus AWAITING_APPROVAL di Approval Gate (belum membuat Jitsi atau mengirim email).",
      parameters: {
        type: "object",
        properties: {
          teamName: { type: "string" },
          mentorId: { type: "string" },
          topic: { type: "string" },
          scheduledAt: { type: "string", description: "Tanggal/waktu ISO 8601 dari availableSlots mentor." },
          agenda: { type: "string" },
        },
        required: ["mentorId", "topic", "scheduledAt"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_competition_milestones",
      description:
        "Menyusun draf timeline milestone lomba eksternal berstatus AWAITING_APPROVAL di Approval Gate.",
      parameters: {
        type: "object",
        properties: {
          teamName: { type: "string" },
          competitionName: { type: "string" },
          finalDeadline: { type: "string", description: "Tanggal deadline akhir dalam ISO 8601 (YYYY-MM-DD)." },
        },
        required: ["competitionName", "finalDeadline"],
      },
    },
  },
];

// ─────────────────────── Intent & Date Parser (untuk Plan + Fallback) ───────────────────────

interface ParsedIntent {
  wantsPortfolio: boolean;
  wantsTeam: boolean;
  wantsMentor: boolean;
  wantsMilestones: boolean;
  competitionName: string;
  competitionType: string;
  mentorTags: string[];
  finalDeadlineIso: string;
}

const INDONESIAN_MONTHS: Record<string, number> = {
  januari: 0,
  jan: 0,
  februari: 1,
  feb: 1,
  maret: 2,
  mar: 2,
  april: 3,
  apr: 3,
  mei: 4,
  may: 4,
  juni: 5,
  jun: 5,
  juli: 6,
  jul: 6,
  agustus: 7,
  agu: 7,
  aug: 7,
  september: 8,
  sep: 8,
  oktober: 9,
  okt: 9,
  oct: 9,
  november: 10,
  nov: 10,
  desember: 11,
  des: 11,
  dec: 11,
};

function parseDeadlineFromPrompt(prompt: string): string {
  const now = new Date();
  const isoMatch = prompt.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) return `${isoMatch[1]}T16:59:00.000Z`;

  const idMatch = prompt
    .toLowerCase()
    .match(/(\d{1,2})\s+(januari|jan|februari|feb|maret|mar|april|apr|mei|may|juni|jun|juli|jul|agustus|agu|aug|september|sep|oktober|okt|oct|november|nov|desember|des|dec)(?:\s+(20\d{2}))?/);

  if (idMatch) {
    const day = Number(idMatch[1]);
    const month = INDONESIAN_MONTHS[idMatch[2]];
    let year = idMatch[3] ? Number(idMatch[3]) : now.getUTCFullYear();
    let candidate = new Date(Date.UTC(year, month, day, 16, 59, 0));
    if (!idMatch[3] && candidate.getTime() < now.getTime() + 2 * 86_400_000) {
      year += 1;
      candidate = new Date(Date.UTC(year, month, day, 16, 59, 0));
    }
    return candidate.toISOString();
  }

  return new Date(now.getTime() + 45 * 86_400_000).toISOString();
}

function parsePromptIntent(prompt: string): ParsedIntent {
  const lower = prompt.toLowerCase();
  const wantsPortfolio = /validasi|portofolio|portfolio|skill\s*vector|profil\s*3h/.test(lower);
  const wantsTeam = /tim|team|3h|hacker|hipster|hustler|rekan|kandidat|match/.test(lower);
  const wantsMentor = /mentor|bimbing|konsultasi|jitsi|dosen|praktisi/.test(lower);
  const wantsMilestones = /milestone|jadwal|timeline|deadline|tenggat|tahap/.test(lower);

  const allFalse = !wantsPortfolio && !wantsTeam && !wantsMentor && !wantsMilestones;

  let competitionType = "fintech";
  if (/agri|tani|pangan|iot|farm/.test(lower)) competitionType = "agritech";
  else if (/health|kesehatan|medis/.test(lower)) competitionType = "healthtech";
  else if (/edtech|pendidik|belajar/.test(lower)) competitionType = "edtech";
  else if (/\bai\b|machine learning|data science/.test(lower)) competitionType = "ai";
  else if (/fintech|keuangan|finance|pembayaran|umkm/.test(lower)) competitionType = "fintech";

  const compMatch = prompt.match(/(?:lomba|kompetisi|hackathon)\s+([A-Za-z0-9\s&-]{3,45}?)(?:,|\.|deadline|tenggat|cari|dan|buat|$)/i);
  const competitionName = compMatch
    ? `Lomba ${compMatch[1].trim()}`
    : competitionType === "fintech"
      ? "Kompetisi Fintech Nasional 2027"
      : `Kompetisi ${competitionType.toUpperCase()} Nasional 2027`;

  const mentorTags = new Set<string>([competitionType]);
  if (/bisnis|business|pitch|strategi|startup/.test(lower)) mentorTags.add("bisnis");
  if (/desain|ui|ux|figma/.test(lower)) mentorTags.add("ui/ux");
  if (/teknis|arsitektur|cloud|coding|backend/.test(lower)) mentorTags.add("software-engineering");
  if (/ai|data|ml/.test(lower)) mentorTags.add("ai");

  return {
    wantsPortfolio,
    wantsTeam: allFalse ? true : wantsTeam,
    wantsMentor: allFalse ? true : wantsMentor,
    wantsMilestones: allFalse ? true : wantsMilestones,
    competitionName,
    competitionType,
    mentorTags: Array.from(mentorTags),
    finalDeadlineIso: parseDeadlineFromPrompt(prompt),
  };
}

function buildInitialPlan(intent: ParsedIntent): PlanStep[] {
  const steps: PlanStep[] = [];
  if (intent.wantsPortfolio) {
    steps.push({
      id: "step-portfolio",
      title: "Validasi Portofolio & Skill Vector 3H",
      description: "Mengekstrak skill vector tervalidasi dari tautan portofolio di profil Anda.",
      status: "pending",
    });
  }
  if (intent.wantsTeam) {
    steps.push({
      id: "step-team",
      title: "Matchmaking Kandidat Tim 3H",
      description: `Kueri PostgreSQL & balancing peran Hacker, Hipster, Hustler untuk ${intent.competitionType}.`,
      status: "pending",
    });
  }
  if (intent.wantsMentor) {
    steps.push({
      id: "step-mentor",
      title: "Pencarian Mentor & Slot Kosong",
      description: `Cocokkan keahlian (${intent.mentorTags.join(", ")}) dan cek bentrok jadwal sesi.`,
      status: "pending",
    });
  }
  if (intent.wantsMilestones) {
    steps.push({
      id: "step-milestones",
      title: "Penyusunan Timeline Milestone Lomba",
      description: `Hitung mundur tahapan lomba menuju tenggat ${intent.finalDeadlineIso.slice(0, 10)}.`,
      status: "pending",
    });
  }
  steps.push({
    id: "step-hitl",
    title: "Human-in-the-Loop Approval Gate",
    description: "Agen berhenti dan menyerahkan seluruh draf aksi permanen untuk dikonfirmasi manusia.",
    status: "pending",
  });
  return steps;
}

// ─────────────────────── Eksekutor Agentic Loop ───────────────────────

export async function runAgentWorkflow(params: {
  userId: string;
  prompt: string;
  onEvent?: (ev: AgentStreamEvent) => void;
}) {
  const emit = (ev: AgentStreamEvent) => {
    try {
      params.onEvent?.(ev);
    } catch {
      // ignore stream listener errors
    }
  };

  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    include: { studentProfile: true },
  });
  if (!user) throw new Error("Pengguna tidak ditemukan.");

  const intent = parsePromptIntent(params.prompt);
  const planSteps = buildInitialPlan(intent);
  const toolLogs: ToolLogEntry[] = [];
  const createdApprovals: SerializedApproval[] = [];

  const apiKey = process.env.SNIFOX_API_KEY?.trim();
  const baseURL = process.env.SNIFOX_BASE_URL?.trim() || "https://api.snifoxai.com/v1";
  const configuredModel = process.env.SNIFOX_MODEL?.trim() || "gpt-4o-mini";
  const forceFallback = process.env.AGENT_FORCE_FALLBACK === "true";
  let usedFallback = !apiKey || forceFallback;

  const run = await prisma.agentRun.create({
    data: {
      userId: params.userId,
      prompt: params.prompt,
      planSteps: planSteps as unknown as Prisma.InputJsonValue,
      toolLogs: [] as unknown as Prisma.InputJsonValue,
      model: usedFallback ? "deterministic-agent-engine" : configuredModel,
      usedFallback,
      status: "RUNNING",
    },
  });

  emit({
    type: "run_created",
    runId: run.id,
    model: run.model ?? configuredModel,
    usedFallback,
  });
  emit({ type: "plan_updated", planSteps: [...planSteps] });

  const pushLog = async (entry: Omit<ToolLogEntry, "id" | "at">) => {
    const full: ToolLogEntry = {
      id: `log-${toolLogs.length + 1}`,
      at: new Date().toISOString(),
      ...entry,
    };
    toolLogs.push(full);
    emit({ type: "log_appended", entry: full });
    await prisma.agentRun.update({
      where: { id: run.id },
      data: {
        planSteps: planSteps as unknown as Prisma.InputJsonValue,
        toolLogs: toolLogs as unknown as Prisma.InputJsonValue,
      },
    });
  };

  const setStepStatus = (stepId: string, status: PlanStep["status"]) => {
    const step = planSteps.find((s) => s.id === stepId);
    if (step) {
      step.status = status;
      emit({ type: "plan_updated", planSteps: [...planSteps] });
    }
  };

  const executeToolCall = async (name: string, rawArgs: Record<string, unknown>): Promise<unknown> => {
    const startedAt = Date.now();
    await pushLog({
      kind: "tool_call",
      tool: name,
      args: rawArgs,
      summary: `Memanggil tool \`${name}\``,
    });

    if (name === "validate_portfolio") {
      setStepStatus("step-portfolio", "running");
      const rawLinks = Array.isArray(user.studentProfile?.portfolioLinks)
        ? (user.studentProfile.portfolioLinks as unknown as PortfolioLinkItem[])
        : [];
      const role3H =
        rawArgs.role3H === "HACKER" || rawArgs.role3H === "HIPSTER" || rawArgs.role3H === "HUSTLER"
          ? rawArgs.role3H
          : (user.studentProfile?.role3h ?? "HUSTLER");
      const res = await toolValidatePortfolio({
        userId: user.id,
        role3H,
        portfolioLinks: rawLinks,
      });
      setStepStatus("step-portfolio", "done");
      await pushLog({
        kind: "tool_result",
        tool: name,
        durationMs: Date.now() - startedAt,
        result: {
          role3H: res.role3H,
          skillScore: res.skillScore,
          validationStatus: res.validationStatus,
          topStrengths: res.validatedSkills.strengths,
        },
        summary: `Portofolio ${res.role3H} tervalidasi (${res.skillScore}/100) · Keunggulan: ${res.validatedSkills.strengths.join(", ")}.`,
      });
      return res;
    }

    if (name === "search_3h_candidates") {
      setStepStatus("step-team", "running");
      const res = await toolSearch3HCandidates({
        competitionType: String(rawArgs.competitionType ?? intent.competitionType),
        requiredRoles: Array.isArray(rawArgs.requiredRoles)
          ? (rawArgs.requiredRoles as Role3H[])
          : undefined,
        minSkillScore: typeof rawArgs.minSkillScore === "number" ? rawArgs.minSkillScore : 60,
        excludeUserIds: [user.id],
      });
      await pushLog({
        kind: "tool_result",
        tool: name,
        durationMs: Date.now() - startedAt,
        result: {
          totalFound: res.totalFound,
          recommendedTeam: res.recommendedTeam.map((c) => ({
            fullName: c.fullName,
            role3h: c.role3h,
            matchScore: c.matchScore,
          })),
        },
        summary: `Ditemukan ${res.totalFound} kandidat 3H di PostgreSQL; ${res.recommendedTeam.length} rekomendasi terbaik dipilih.`,
      });
      return res;
    }

    if (name === "propose_team_formation") {
      const members = Array.isArray(rawArgs.memberUserIds)
        ? (rawArgs.memberUserIds as Array<{
            userId: string;
            role3h: Role3H;
            matchScore?: number;
            matchReason?: string;
          }>)
        : [];
      const res = await toolProposeTeamFormation({
        agentRunId: run.id,
        leaderId: user.id,
        teamName: String(rawArgs.teamName ?? `Tim ${intent.competitionType.toUpperCase()} CoMatch`),
        competitionName: String(rawArgs.competitionName ?? intent.competitionName),
        competitionCategory: String(rawArgs.competitionCategory ?? intent.competitionType),
        description: typeof rawArgs.description === "string" ? rawArgs.description : undefined,
        memberUserIds: members,
      });
      createdApprovals.push(res.approval);
      setStepStatus("step-team", "done");
      emit({ type: "approval_created", approval: res.approval });
      await pushLog({
        kind: "tool_result",
        tool: name,
        durationMs: Date.now() - startedAt,
        result: { approvalId: res.approval.id, status: res.status },
        summary: `Draf tim "${rawArgs.teamName}" dibuat di Approval Gate (belum dikunci).`,
      });
      return res;
    }

    if (name === "find_available_mentors") {
      setStepStatus("step-mentor", "running");
      const tags = Array.isArray(rawArgs.expertiseTags)
        ? rawArgs.expertiseTags.map(String)
        : intent.mentorTags;
      const res = await toolFindAvailableMentors({
        expertiseTags: tags,
        preferredDateRange:
          typeof rawArgs.preferredDateRange === "string" ? rawArgs.preferredDateRange : undefined,
      });
      await pushLog({
        kind: "tool_result",
        tool: name,
        durationMs: Date.now() - startedAt,
        result: {
          totalFound: res.totalFound,
          topMentor: res.mentors[0]
            ? {
                fullName: res.mentors[0].fullName,
                relevanceScore: res.mentors[0].relevanceScore,
                slots: res.mentors[0].availableSlots.length,
              }
            : null,
        },
        summary: `Ditemukan ${res.totalFound} mentor; top match: ${res.mentors[0]?.fullName ?? "-"} (${res.mentors[0]?.availableSlots.length ?? 0} slot kosong).`,
      });
      return res;
    }

    if (name === "propose_mentorship_session") {
      const res = await toolProposeMentorshipSession({
        agentRunId: run.id,
        teamName: typeof rawArgs.teamName === "string" ? rawArgs.teamName : undefined,
        mentorId: String(rawArgs.mentorId),
        topic: String(rawArgs.topic ?? `Review strategi ${intent.competitionName}`),
        scheduledAt: String(rawArgs.scheduledAt ?? new Date(Date.now() + 2 * 86_400_000).toISOString()),
        agenda: typeof rawArgs.agenda === "string" ? rawArgs.agenda : undefined,
      });
      createdApprovals.push(res.approval);
      setStepStatus("step-mentor", "done");
      emit({ type: "approval_created", approval: res.approval });
      await pushLog({
        kind: "tool_result",
        tool: name,
        durationMs: Date.now() - startedAt,
        result: { approvalId: res.approval.id, status: res.status },
        summary: `Draf sesi mentoring dibuat di Approval Gate (belum mengunci jadwal / Jitsi).`,
      });
      return res;
    }

    if (name === "propose_competition_milestones") {
      setStepStatus("step-milestones", "running");
      const res = await toolProposeCompetitionMilestones({
        agentRunId: run.id,
        teamName: typeof rawArgs.teamName === "string" ? rawArgs.teamName : undefined,
        competitionName: String(rawArgs.competitionName ?? intent.competitionName),
        finalDeadline: String(rawArgs.finalDeadline ?? intent.finalDeadlineIso),
      });
      createdApprovals.push(res.approval);
      setStepStatus("step-milestones", "done");
      emit({ type: "approval_created", approval: res.approval });
      await pushLog({
        kind: "tool_result",
        tool: name,
        durationMs: Date.now() - startedAt,
        result: { approvalId: res.approval.id, status: res.status },
        summary: `Draf 5 milestone lomba menuju ${String(rawArgs.finalDeadline ?? intent.finalDeadlineIso).slice(0, 10)} dibuat di Approval Gate.`,
      });
      return res;
    }

    throw new Error(`Tool tidak dikenal: ${name}`);
  };

  let finalSummary = "";

  // ── Jalur 1: SnifoxAI OpenAI-compatible Tool Calling Loop ──
  if (!usedFallback && apiKey) {
    try {
      await pushLog({
        kind: "thought",
        summary: `Memecah instruksi menjadi ${planSteps.length} sub-tugas melalui SnifoxAI (${configuredModel}).`,
      });

      const client = new OpenAI({ apiKey, baseURL, timeout: 30_000 });
      const userRole3H = user.studentProfile?.role3h ?? "HUSTLER";
      const missingRoles: Role3H[] = (["HACKER", "HIPSTER", "HUSTLER"] as Role3H[]).filter(
        (r) => r !== userRole3H,
      );

      const messages: ChatCompletionMessageParam[] = [
        {
          role: "system",
          content: [
            "Kamu adalah CoMatch AI Agent untuk kolaborasi tim kompetisi 3H (Hacker, Hipster, Hustler).",
            "ATURAN WAJIB:",
            "1. Gunakan tool untuk kueri PostgreSQL secara nyata. JANGAN mengarang userId atau mentorId.",
            "2. Jika user meminta validasi portofolio/profil, panggil `validate_portfolio` terlebih dahulu.",
            "3. Setelah menemukan kandidat 3H lewat `search_3h_candidates`, WAJIB panggil `propose_team_formation` dengan userId dari hasil tool.",
            "4. Setelah menemukan mentor lewat `find_available_mentors`, WAJIB panggil `propose_mentorship_session` memakai mentorId dan salah satu availableSlots.",
            "5. Jika user meminta milestone/jadwal lomba, panggil `propose_competition_milestones`.",
            "6. Semua aksi permanen berhenti di Approval Gate (HITL). Setelah memanggil semua tool `propose_*`, tulis ringkasan singkat dalam Bahasa Indonesia yang meminta pengguna meninjau dan menekan tombol Approve.",
            `Konteks pengguna: nama="${user.fullName}", peran3H="${userRole3H}", peran yang dibutuhkan untuk melengkapi 3H=${JSON.stringify(missingRoles)}, tanggal hari ini=${new Date().toISOString().slice(0, 10)}.`,
          ].join("\n"),
        },
        { role: "user", content: params.prompt },
      ];

      for (let turn = 0; turn < 7; turn++) {
        const completion = await client.chat.completions.create({
          model: configuredModel,
          messages,
          tools: AGENT_TOOLS,
          tool_choice: "auto",
          temperature: 0.2,
        });

        const msg = completion.choices[0]?.message;
        if (!msg) break;
        messages.push(msg);

        if (!msg.tool_calls || msg.tool_calls.length === 0) {
          finalSummary = msg.content ?? "";
          break;
        }

        for (const call of msg.tool_calls) {
          if (call.type !== "function") continue;
          let parsedArgs: Record<string, unknown> = {};
          try {
            parsedArgs = JSON.parse(call.function.arguments || "{}") as Record<string, unknown>;
          } catch {
            parsedArgs = {};
          }
          try {
            const result = await executeToolCall(call.function.name, parsedArgs);
            messages.push({
              role: "tool",
              tool_call_id: call.id,
              content: JSON.stringify(result),
            });
          } catch (toolErr) {
            const errMsg = toolErr instanceof Error ? toolErr.message : "Tool gagal dieksekusi";
            await pushLog({
              kind: "error",
              tool: call.function.name,
              summary: `Tool ${call.function.name} gagal: ${errMsg}`,
            });
            messages.push({
              role: "tool",
              tool_call_id: call.id,
              content: JSON.stringify({ error: errMsg }),
            });
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "SnifoxAI tidak dapat dijangkau";
      console.warn("[agent] SnifoxAI gagal, beralih ke Deterministic Agentic Fallback:", msg);
      usedFallback = true;
      await pushLog({
        kind: "thought",
        summary: `SnifoxAI tidak merespons (${msg}). Beralih otomatis ke Deterministic Agentic Engine agar seluruh Tool Calling & HITL tetap berjalan stabil.`,
      });
    }
  }

  // ── Jalur 2: Deterministic Agentic Fallback (tetap mengeksekusi tool PostgreSQL nyata!) ──
  const hasLockTeam = createdApprovals.some((a) => a.actionType === "LOCK_TEAM");
  const hasMentorship = createdApprovals.some((a) => a.actionType === "SCHEDULE_MENTORSHIP");
  const hasMilestones = createdApprovals.some((a) => a.actionType === "SAVE_MILESTONES");
  const portfolioAlreadyDone = planSteps.find((s) => s.id === "step-portfolio")?.status === "done";

  if (usedFallback) {
    if (createdApprovals.length === 0) {
      await pushLog({
        kind: "thought",
        summary: `Menjalankan Task Decomposition (${planSteps.length} tahap) terhadap database PostgreSQL nyata untuk "${intent.competitionName}".`,
      });
    }

    const userRole3H = user.studentProfile?.role3h ?? "HUSTLER";
    const missingRoles: Role3H[] = (["HACKER", "HIPSTER", "HUSTLER"] as Role3H[]).filter(
      (r) => r !== userRole3H,
    );
    const teamName = `Tim ${intent.competitionType.charAt(0).toUpperCase() + intent.competitionType.slice(1)} Nusantara`;

    if (intent.wantsPortfolio && !portfolioAlreadyDone) {
      await executeToolCall("validate_portfolio", { role3H: userRole3H });
    }

    if (intent.wantsTeam && !hasLockTeam) {
      const searchRes = (await executeToolCall("search_3h_candidates", {
        competitionType: intent.competitionType,
        requiredRoles: missingRoles,
        minSkillScore: 60,
      })) as Awaited<ReturnType<typeof toolSearch3HCandidates>>;

      await executeToolCall("propose_team_formation", {
        teamName,
        competitionName: intent.competitionName,
        competitionCategory: intent.competitionType,
        description: `Tim 3H lintas disiplin untuk ${intent.competitionName} hasil Hybrid Smart Matchmaking.`,
        memberUserIds: searchRes.recommendedTeam.map((c) => ({
          userId: c.userId,
          role3h: c.role3h,
          matchScore: c.matchScore,
          matchReason: c.matchReason,
        })),
      });
    }

    if (intent.wantsMentor && !hasMentorship) {
      const mentorRes = (await executeToolCall("find_available_mentors", {
        expertiseTags: intent.mentorTags,
        preferredDateRange: "7 hari ke depan",
      })) as Awaited<ReturnType<typeof toolFindAvailableMentors>>;

      const topMentor = mentorRes.mentors[0];
      if (topMentor) {
        const chosenSlot =
          topMentor.availableSlots[0] ?? new Date(Date.now() + 2 * 86_400_000).toISOString();
        await executeToolCall("propose_mentorship_session", {
          teamName,
          mentorId: topMentor.mentorId,
          topic: `Validasi Ide & Strategi ${intent.competitionName}`,
          scheduledAt: chosenSlot,
          agenda: `Review komposisi tim 3H, validasi solusi ${intent.competitionType}, dan persiapan pitch deck.`,
        });
      }
    }

    if (intent.wantsMilestones && !hasMilestones) {
      await executeToolCall("propose_competition_milestones", {
        teamName,
        competitionName: intent.competitionName,
        finalDeadline: intent.finalDeadlineIso,
      });
    }

    finalSummary = `Agen telah menyelesaikan analisis untuk **${intent.competitionName}** dan menyiapkan **${createdApprovals.length} draf aksi** di Approval Gate. Anda dapat menyesuaikan nama tim, slot mentor, atau jadwal milestone sebelum menekan **Approve** untuk mengeksekusi aksi permanen.`;
  }

  // ── Berhenti di HITL Approval Gate ──
  const finalStatus = createdApprovals.length > 0 ? "AWAITING_APPROVAL" : "COMPLETED";
  if (createdApprovals.length > 0) {
    setStepStatus("step-hitl", "awaiting_approval");
    await pushLog({
      kind: "approval_gate",
      summary: `Berhenti di Human-in-the-Loop Approval Gate (${createdApprovals.length} usulan menunggu persetujuan manusia).`,
    });
  } else {
    setStepStatus("step-hitl", "done");
  }

  if (!finalSummary) {
    finalSummary = `Eksekusi selesai dengan ${createdApprovals.length} draf menunggu konfirmasi Anda di Approval Gate.`;
  }

  await prisma.agentRun.update({
    where: { id: run.id },
    data: {
      status: finalStatus,
      usedFallback,
      finalSummary,
      planSteps: planSteps as unknown as Prisma.InputJsonValue,
      toolLogs: toolLogs as unknown as Prisma.InputJsonValue,
    },
  });

  emit({
    type: "run_completed",
    runId: run.id,
    status: finalStatus,
    finalSummary,
    usedFallback,
  });

  return {
    runId: run.id,
    status: finalStatus,
    usedFallback,
    planSteps,
    toolLogs,
    approvals: createdApprovals,
    finalSummary,
  };
}
