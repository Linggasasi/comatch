"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCheck,
  ChevronRight,
  Clock,
  Loader2,
  Pencil,
  Play,
  ShieldAlert,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
  AgentStreamEvent,
  LockTeamPayload,
  PlanStep,
  SaveMilestonesPayload,
  ScheduleMentorshipPayload,
  SerializedApproval,
  ToolLogEntry,
} from "@/lib/ai/types";

interface TeamSummary {
  id: string;
  name: string;
  competitionName: string;
  status: string;
  members: Array<{
    id: string;
    assignedRole3h: string;
    memberStatus: string;
    matchScore: number | null;
    user: { id: string; fullName: string; university: string | null };
  }>;
  _count: { milestones: number; sessions: number };
}

interface StoredAgentRun {
  id: string;
  prompt: string;
  status: string;
  model: string | null;
  usedFallback: boolean;
  finalSummary: string | null;
  planSteps: PlanStep[];
  toolLogs: ToolLogEntry[];
  approvals: SerializedApproval[];
  createdAt: string;
}

interface ApprovalOverridesPayload {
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

const SAMPLE_PROMPTS = [
  {
    label: "Fintech + Validasi 3H",
    text: "Validasi portofolio 3H saya, bentuk tim 3H untuk lomba Fintech Nasional deadline 20 Februari 2027, carikan mentor bisnis, dan susun jadwal milestone.",
  },
  {
    label: "Hackathon AgriTech",
    text: "Carikan rekan Hacker dan Hipster untuk Hackathon AgriTech deadline 15 Maret 2027 serta jadwalkan sesi mentoring agritech.",
  },
  {
    label: "AI & Data Science",
    text: "Bentuk tim 3H untuk kompetisi AI & Data Science deadline 30 Maret 2027, carikan mentor machine learning, dan buat timeline milestone.",
  },
];

const ROLE_PILL: Record<string, string> = {
  HACKER: "bg-[#F5F5F7] text-[#1D1D1F]",
  HIPSTER: "bg-[#F5F5F7] text-[#1D1D1F]",
  HUSTLER: "bg-[#F5F5F7] text-[#1D1D1F]",
};

const ACTION_ORDER: Record<string, number> = {
  LOCK_TEAM: 0,
  SCHEDULE_MENTORSHIP: 1,
  SAVE_MILESTONES: 2,
};

function formatDateID(iso: string) {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    });
  } catch {
    return iso;
  }
}

function toDateInputValue(iso: string) {
  try {
    return new Date(iso).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

export function CommandCenter({
  userName,
  role3h,
  skillScore = 0,
  validationStatus = "UNVALIDATED",
  initialStats = { sessionsCount: 0, milestonesDone: 0, milestonesTotal: 0 },
}: {
  userName: string;
  role3h?: string;
  skillScore?: number;
  validationStatus?: string;
  initialStats?: {
    sessionsCount: number;
    milestonesDone: number;
    milestonesTotal: number;
  };
}) {
  const [prompt, setPrompt] = useState(SAMPLE_PROMPTS[0].text);
  const [running, setRunning] = useState(false);
  const [rightTab, setRightTab] = useState<"approvals" | "teams" | "history">("approvals");

  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [runStatus, setRunStatus] = useState<string>("IDLE");
  const [runModel, setRunModel] = useState<string>("");
  const [usedFallback, setUsedFallback] = useState(false);
  const [planSteps, setPlanSteps] = useState<PlanStep[]>([]);
  const [toolLogs, setToolLogs] = useState<ToolLogEntry[]>([]);
  const [approvals, setApprovals] = useState<SerializedApproval[]>([]);
  const [finalSummary, setFinalSummary] = useState<string>("");

  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [approvingAll, setApprovingAll] = useState(false);
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [history, setHistory] = useState<StoredAgentRun[]>([]);

  const loadWorkspaceData = useCallback(async () => {
    try {
      const [teamsRes, runsRes] = await Promise.all([
        fetch("/api/teams", { cache: "no-store" }),
        fetch("/api/agent/runs", { cache: "no-store" }),
      ]);
      if (teamsRes.ok) {
        const tData = (await teamsRes.json()) as { teams: TeamSummary[] };
        setTeams(tData.teams ?? []);
      }
      if (runsRes.ok) {
        const rData = (await runsRes.json()) as { runs: StoredAgentRun[] };
        const runs = rData.runs ?? [];
        setHistory(runs);
        setActiveRunId((current) => {
          if (current) return current;
          const latest = runs[0];
          if (latest) {
            setRunStatus(latest.status);
            setRunModel(latest.model ?? "");
            setUsedFallback(latest.usedFallback);
            setPlanSteps(Array.isArray(latest.planSteps) ? latest.planSteps : []);
            setToolLogs(Array.isArray(latest.toolLogs) ? latest.toolLogs : []);
            setApprovals(latest.approvals ?? []);
            setFinalSummary(latest.finalSummary ?? "");
            return latest.id;
          }
          return null;
        });
      }
    } catch {
      // ignore initial load error
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadWorkspaceData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadWorkspaceData]);

  const handleRunAgent = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!prompt.trim() || running) return;

    setRunning(true);
    setRightTab("approvals");
    setRunStatus("RUNNING");
    setPlanSteps([]);
    setToolLogs([]);
    setApprovals([]);
    setFinalSummary("");
    setActiveRunId(null);

    try {
      const res = await fetch("/api/agent/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt.trim() }),
      });

      if (!res.ok || !res.body) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(errData.error ?? "Gagal menjalankan agen.");
        setRunStatus("FAILED");
        setRunning(false);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const chunk of parts) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const ev = JSON.parse(jsonStr) as AgentStreamEvent;
            if (ev.type === "run_created") {
              setActiveRunId(ev.runId);
              setRunModel(ev.model);
              setUsedFallback(ev.usedFallback);
            } else if (ev.type === "plan_updated") {
              setPlanSteps(ev.planSteps);
            } else if (ev.type === "log_appended") {
              setToolLogs((prev) => [...prev, ev.entry]);
            } else if (ev.type === "approval_created") {
              setApprovals((prev) => [...prev, ev.approval]);
            } else if (ev.type === "run_completed") {
              setRunStatus(ev.status);
              setFinalSummary(ev.finalSummary);
              setUsedFallback(ev.usedFallback);
            } else if (ev.type === "run_error") {
              toast.error(ev.message);
              setRunStatus("FAILED");
            }
          } catch {
            // ignore malformed SSE line
          }
        }
      }

      toast.success("Eksekusi agen selesai. Silakan tinjau draf di Approval Gate.");
      await loadWorkspaceData();
    } catch {
      toast.error("Koneksi stream agen terputus.");
      setRunStatus("FAILED");
    } finally {
      setRunning(false);
    }
  };

  const handleDecision = async (
    approvalId: string,
    decision: "APPROVED" | "REJECTED",
    options?: { note?: string; overrides?: ApprovalOverridesPayload },
  ): Promise<boolean> => {
    setDecidingId(approvalId);
    try {
      const res = await fetch(`/api/approvals/${approvalId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          note: options?.note?.trim() || undefined,
          overrides: options?.overrides,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        approval?: SerializedApproval;
        createdResource?: { type?: string };
      };
      if (!res.ok) {
        toast.error(data.error ?? "Gagal memproses keputusan.");
        return false;
      }

      setApprovals((prev) =>
        prev.map((a) =>
          a.id === approvalId
            ? {
                ...a,
                status: decision,
                payload: (data.approval?.payload as SerializedApproval["payload"]) ?? a.payload,
                decisionNote: options?.note?.trim() || a.decisionNote,
                decidedAt: new Date().toISOString(),
              }
            : a,
        ),
      );

      if (decision === "APPROVED") {
        const resType = data.createdResource?.type;
        if (resType === "team") {
          toast.success("Tim 3H berhasil dikunci & undangan dikirim.");
        } else if (resType === "mentorship_session") {
          toast.success("Permintaan mentoring terkirim ke Mentor. Switch ke Mentor untuk membuat Jitsi.");
        } else if (resType === "milestones") {
          toast.success("Milestone disimpan beserta pengingat H-24 jam.");
        } else {
          toast.success("Usulan disetujui.");
        }
      } else {
        toast.info("Usulan ditolak.");
      }

      await loadWorkspaceData();
      setApprovals((current) => {
        const stillPending = current.some((a) => a.status === "PENDING");
        if (!stillPending) setRunStatus("COMPLETED");
        return current;
      });
      return true;
    } catch {
      toast.error("Gagal menghubungi server.");
      return false;
    } finally {
      setDecidingId(null);
    }
  };

  const handleApproveAll = async () => {
    const orderedPending = approvals
      .filter((a) => a.status === "PENDING")
      .sort((a, b) => (ACTION_ORDER[a.actionType] ?? 9) - (ACTION_ORDER[b.actionType] ?? 9));

    if (orderedPending.length === 0) return;
    setApprovingAll(true);
    try {
      for (const item of orderedPending) {
        const ok = await handleDecision(item.id, "APPROVED", {
          note: "Disetujui berurutan melalui HITL Approval Gate.",
        });
        if (!ok) break;
      }
    } finally {
      setApprovingAll(false);
    }
  };

  const pendingCount = approvals.filter((a) => a.status === "PENDING").length;
  const totalSessions = Math.max(
    initialStats.sessionsCount,
    teams.reduce((acc, t) => acc + t._count.sessions, 0),
  );
  const totalMilestones = Math.max(
    initialStats.milestonesTotal,
    teams.reduce((acc, t) => acc + t._count.milestones, 0),
  );

  return (
    <div className="flex min-h-screen flex-col bg-white">
      {/* Compact Top Utility Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-6 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[15px] font-semibold tracking-[-0.015em] text-[#09090B]">
            Agentic Desk
          </h1>
          <span className="text-[#D4D4D8]">/</span>
          <span className="text-xs text-[#52525B]">{userName}</span>
          {role3h && (
            <span
              className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                ROLE_PILL[role3h] ?? "bg-[#F4F5F7] text-[#3F3F46]"
              }`}
            >
              {role3h}
            </span>
          )}
        </div>

        {/* Quiet Inline Live Metrics */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#71717A] tabular-nums">
          <span>
            Skor 3H <strong className="font-semibold text-[#09090B]">{skillScore}</strong>
            <span className="text-[#A1A1AA]">/100</span>
            {validationStatus === "VALIDATED" && (
              <span className="ml-1 text-[#059669]">✓</span>
            )}
          </span>
          <span className="hidden text-[#E5E7EB] sm:inline">|</span>
          <span>
            Tim <strong className="font-semibold text-[#09090B]">{teams.length}</strong>
          </span>
          <span>
            Sesi <strong className="font-semibold text-[#09090B]">{totalSessions}</strong>
          </span>
          <span>
            Milestone{" "}
            <strong className="font-semibold text-[#09090B]">
              {initialStats.milestonesDone}/{totalMilestones}
            </strong>
          </span>
        </div>
      </div>

      {/* Full-Bleed Split-Pane Workbench */}
      <div className="grid flex-1 lg:grid-cols-12">
        {/* LEFT PANE: Composer + Live Execution Stream */}
        <div className="flex flex-col border-b border-[#E5E7EB] bg-[#FAFAFB] lg:col-span-5 lg:border-r lg:border-b-0">
          {/* Prompt Composer */}
          <div className="border-b border-[#E5E7EB] p-5">
            <form onSubmit={handleRunAgent} className="space-y-3">
              <div className="overflow-hidden rounded-xl border border-[#D2D2D7] bg-white transition focus-within:border-[#0071E3] focus-within:ring-2 focus-within:ring-[#0071E3]/15">
                <Textarea
                  id="agent-prompt"
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Tulis instruksi lomba, kebutuhan peran 3H, mentor, dan deadline..."
                  className="min-h-[82px] resize-none border-0 bg-transparent px-3.5 py-3 text-[13px] leading-relaxed text-[#1D1D1F] shadow-none focus-visible:ring-0"
                />
                <div className="flex items-center justify-between border-t border-[#F0F0F2] bg-[#FAFAFC] px-3 py-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SAMPLE_PROMPTS.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => setPrompt(s.text)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                          prompt === s.text
                            ? "bg-[#1D1D1F] text-white"
                            : "text-[#6E6E73] hover:bg-black/[0.05] hover:text-[#1D1D1F]"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={running || !prompt.trim()}
                    className="h-7.5 gap-1.5 rounded-full bg-[#0071E3] px-3.5 text-xs font-medium text-white hover:bg-[#0077ED]"
                  >
                    {running ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Menjalankan
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3 fill-current" />
                        Jalankan
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </form>
          </div>

          {/* Live Execution Trace */}
          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xs font-semibold text-[#09090B]">Execution Trace</h2>
                {runModel && (
                  <p className="mt-0.5 font-mono text-[11px] text-[#71717A]">
                    {runModel} {usedFallback ? "· deterministic" : "· live llm"}
                  </p>
                )}
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  runStatus === "AWAITING_APPROVAL"
                    ? "bg-[#FEF3C7] text-[#92400E]"
                    : runStatus === "COMPLETED"
                      ? "bg-[#ECFDF3] text-[#027A48]"
                      : runStatus === "RUNNING"
                        ? "bg-[#EFF4FF] text-[#0052FF]"
                        : "bg-[#F4F5F7] text-[#71717A]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    runStatus === "AWAITING_APPROVAL"
                      ? "bg-[#D97706]"
                      : runStatus === "COMPLETED"
                        ? "bg-[#059669]"
                        : runStatus === "RUNNING"
                          ? "animate-pulse bg-[#0052FF]"
                          : "bg-[#A1A1AA]"
                  }`}
                />
                {runStatus === "AWAITING_APPROVAL"
                  ? "Menunggu persetujuan"
                  : runStatus === "RUNNING"
                    ? "Berjalan"
                    : runStatus === "COMPLETED"
                      ? "Selesai"
                      : "Siap"}
              </span>
            </div>

            {/* Plan Steps (Flat Checklist) */}
            {planSteps.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[#71717A]">Tahap kerja</p>
                <div className="space-y-1">
                  {planSteps.map((step) => (
                    <div
                      key={step.id}
                      className="flex items-start gap-2.5 rounded-md px-2 py-1.5 text-xs"
                    >
                      <div className="mt-0.5 shrink-0">
                        {step.status === "done" && <Check className="h-3.5 w-3.5 text-[#059669]" />}
                        {step.status === "running" && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0052FF]" />
                        )}
                        {step.status === "awaiting_approval" && (
                          <ShieldAlert className="h-3.5 w-3.5 text-[#D97706]" />
                        )}
                        {step.status === "pending" && <Clock className="h-3.5 w-3.5 text-[#A1A1AA]" />}
                        {step.status === "failed" && (
                          <AlertCircle className="h-3.5 w-3.5 text-[#DC2626]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-[#09090B]">{step.title}</p>
                        <p className="text-[11px] text-[#71717A]">{step.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-10 text-center text-xs text-[#71717A]">
                Tekan <strong className="text-[#09090B]">Jalankan</strong> untuk memulai penalaran
                agen dan pemanggilan tool ke PostgreSQL.
              </div>
            )}

            {/* Tool Execution Stream (Flat Timeline Rows) */}
            {toolLogs.length > 0 && (
              <div className="space-y-2 border-t border-[#E5E7EB] pt-4">
                <p className="text-[11px] font-medium text-[#71717A]">
                  Log eksekusi ({toolLogs.length})
                </p>
                <div className="divide-y divide-[#ECEEF2] rounded-lg border border-[#E5E7EB] bg-white">
                  {toolLogs.map((log) => (
                    <div key={log.id} className="px-3 py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 font-mono text-[11px] font-medium text-[#09090B]">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              log.kind === "tool_result"
                                ? "bg-[#059669]"
                                : log.kind === "approval_gate"
                                  ? "bg-[#D97706]"
                                  : log.kind === "error"
                                    ? "bg-[#DC2626]"
                                    : "bg-[#0052FF]"
                            }`}
                          />
                          {log.tool ?? log.kind}
                        </span>
                        <div className="flex items-center gap-2 font-mono text-[10px] text-[#71717A] tabular-nums">
                          {typeof log.durationMs === "number" && (
                            <span className="text-[#09090B]">{log.durationMs}ms</span>
                          )}
                          <span>{new Date(log.at).toLocaleTimeString("id-ID")}</span>
                        </div>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#52525B]">
                        {log.summary}
                      </p>
                      {(log.args || log.result !== undefined) && (
                        <div className="mt-1.5 flex flex-col gap-1">
                          {log.args && (
                            <details>
                              <summary className="cursor-pointer select-none font-mono text-[10px] text-[#71717A] hover:text-[#09090B]">
                                <ChevronRight className="mr-0.5 inline h-3 w-3" />
                                Parameter
                              </summary>
                              <pre className="mt-1 overflow-x-auto rounded bg-[#0B0C0F] p-2.5 font-mono text-[10px] text-[#E4E4E7]">
                                {JSON.stringify(log.args, null, 2)}
                              </pre>
                            </details>
                          )}
                          {log.result !== undefined && (
                            <details>
                              <summary className="cursor-pointer select-none font-mono text-[10px] text-[#059669] hover:underline">
                                <ChevronRight className="mr-0.5 inline h-3 w-3" />
                                Output PostgreSQL
                              </summary>
                              <pre className="mt-1 overflow-x-auto rounded bg-[#0B0C0F] p-2.5 font-mono text-[10px] text-[#6EE7B7]">
                                {JSON.stringify(log.result, null, 2)}
                              </pre>
                            </details>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANE: Tabbed Approval Gate / Teams / History */}
        <div className="flex flex-col bg-white lg:col-span-7">
          {/* Underline Tab Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-6">
            <div className="flex items-center gap-6">
              {[
                { key: "approvals" as const, label: "Approval Gate", count: approvals.length },
                { key: "teams" as const, label: "Tim Terkunci", count: teams.length },
                { key: "history" as const, label: "Riwayat", count: history.length },
              ].map((t) => {
                const active = rightTab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setRightTab(t.key)}
                    className={`relative flex items-center gap-1.5 py-3 text-[13px] font-medium transition-colors ${
                      active ? "text-[#09090B]" : "text-[#71717A] hover:text-[#09090B]"
                    }`}
                  >
                    {t.label}
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[11px] tabular-nums ${
                        active
                          ? "bg-[#09090B] text-white"
                          : "bg-[#F4F5F7] text-[#52525B]"
                      }`}
                    >
                      {t.count}
                    </span>
                    {active && (
                      <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#09090B]" />
                    )}
                  </button>
                );
              })}
            </div>

            {rightTab === "approvals" && pendingCount > 1 && (
              <Button
                size="sm"
                onClick={handleApproveAll}
                disabled={approvingAll || decidingId !== null}
                className="my-2 h-7.5 gap-1.5 rounded-full bg-[#0071E3] px-3.5 text-xs font-medium text-white hover:bg-[#0077ED]"
              >
                {approvingAll ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCheck className="h-3.5 w-3.5" />
                )}
                Approve semua ({pendingCount})
              </Button>
            )}
          </div>

          {/* Right Pane Content */}
          <div className="flex-1 overflow-y-auto">
            {rightTab === "approvals" && (
              <div>
                {finalSummary && (
                  <div className="border-b border-[#ECEEF2] bg-[#FAFAFB] px-6 py-3 text-xs leading-relaxed text-[#3F3F46]">
                    {finalSummary.replace(/\*\*/g, "")}
                  </div>
                )}

                {approvals.length === 0 ? (
                  <div className="px-6 py-20 text-center text-sm text-[#71717A]">
                    Belum ada draf yang menunggu persetujuan. Jalankan instruksi di panel kiri
                    untuk menghasilkan usulan tim 3H, mentor, dan milestone.
                  </div>
                ) : (
                  <div className="divide-y divide-[#ECEEF2]">
                    {approvals.map((approval) => (
                      <ApprovalRow
                        key={approval.id}
                        approval={approval}
                        busy={decidingId === approval.id || approvingAll}
                        onDecide={handleDecision}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {rightTab === "teams" && (
              <div className="divide-y divide-[#ECEEF2]">
                {teams.length === 0 ? (
                  <p className="px-6 py-16 text-center text-sm text-[#71717A]">
                    Belum ada tim yang dikunci.
                  </p>
                ) : (
                  teams.map((t) => (
                    <div key={t.id} className="px-6 py-5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-[#09090B]">{t.name}</h3>
                          <p className="mt-0.5 text-xs text-[#71717A]">{t.competitionName}</p>
                        </div>
                        <span className="rounded-full bg-[#ECFDF3] px-2 py-0.5 text-[11px] font-medium text-[#027A48]">
                          {t.status}
                        </span>
                      </div>
                      <div className="mt-3 divide-y divide-[#F1F2F5] rounded-lg border border-[#ECEEF2]">
                        {t.members.map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between px-3 py-2 text-xs"
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                  ROLE_PILL[m.assignedRole3h] ?? "bg-[#F4F5F7]"
                                }`}
                              >
                                {m.assignedRole3h}
                              </span>
                              <span className="font-medium text-[#09090B]">{m.user.fullName}</span>
                              <span className="hidden text-[#71717A] sm:inline">
                                {m.user.university}
                              </span>
                            </div>
                            {m.matchScore && (
                              <span className="font-mono text-[11px] text-[#52525B] tabular-nums">
                                {m.matchScore}%
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                      <p className="mt-2.5 text-xs text-[#71717A] tabular-nums">
                        {t._count.sessions} sesi mentoring · {t._count.milestones} milestone aktif
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}

            {rightTab === "history" && (
              <div className="divide-y divide-[#ECEEF2]">
                {history.length === 0 ? (
                  <p className="px-6 py-16 text-center text-sm text-[#71717A]">
                    Belum ada riwayat eksekusi agen.
                  </p>
                ) : (
                  history.map((run) => (
                    <button
                      key={run.id}
                      type="button"
                      onClick={() => {
                        setActiveRunId(run.id);
                        setRunStatus(run.status);
                        setRunModel(run.model ?? "");
                        setUsedFallback(run.usedFallback);
                        setPlanSteps(Array.isArray(run.planSteps) ? run.planSteps : []);
                        setToolLogs(Array.isArray(run.toolLogs) ? run.toolLogs : []);
                        setApprovals(run.approvals ?? []);
                        setFinalSummary(run.finalSummary ?? "");
                        setRightTab("approvals");
                      }}
                      className={`flex w-full items-start justify-between gap-4 px-6 py-4 text-left transition hover:bg-[#FAFAFB] ${
                        activeRunId === run.id ? "bg-[#F8FAFF]" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="line-clamp-1 text-sm font-medium text-[#09090B]">
                          {run.prompt}
                        </p>
                        <p className="mt-1 text-xs text-[#71717A]">
                          {formatDateID(run.createdAt)} · {run.approvals.length} approval gate
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#F4F5F7] px-2 py-0.5 text-[11px] font-medium text-[#52525B]">
                        {run.status}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ApprovalRow({
  approval,
  busy,
  onDecide,
}: {
  approval: SerializedApproval;
  busy: boolean;
  onDecide: (
    id: string,
    decision: "APPROVED" | "REJECTED",
    options?: { note?: string; overrides?: ApprovalOverridesPayload },
  ) => Promise<boolean>;
}) {
  const isPending = approval.status === "PENDING";
  const [editing, setEditing] = useState(false);
  const [decisionNote, setDecisionNote] = useState(approval.decisionNote ?? "");

  const teamPayload = approval.payload as LockTeamPayload;
  const mentorPayload = approval.payload as ScheduleMentorshipPayload;
  const msPayload = approval.payload as SaveMilestonesPayload;

  const [editTeamName, setEditTeamName] = useState(teamPayload.teamName ?? "");
  const [editCompName, setEditCompName] = useState(
    teamPayload.competitionName ?? msPayload.competitionName ?? "",
  );
  const [editTopic, setEditTopic] = useState(mentorPayload.topic ?? "");
  const [editAgenda, setEditAgenda] = useState(mentorPayload.agenda ?? "");
  const [editSlot, setEditSlot] = useState(mentorPayload.scheduledAt ?? "");
  const [editMilestones, setEditMilestones] = useState(
    Array.isArray(msPayload.milestones) ? msPayload.milestones : [],
  );

  const buildOverrides = (): ApprovalOverridesPayload | undefined => {
    if (!editing) return undefined;
    if (approval.actionType === "LOCK_TEAM") {
      return { teamName: editTeamName, competitionName: editCompName };
    }
    if (approval.actionType === "SCHEDULE_MENTORSHIP") {
      return { topic: editTopic, agenda: editAgenda, scheduledAt: editSlot };
    }
    if (approval.actionType === "SAVE_MILESTONES") {
      return { competitionName: editCompName, milestones: editMilestones };
    }
    return undefined;
  };

  return (
    <div className={`px-6 py-5 ${approval.status === "REJECTED" ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className={`h-2 w-2 rounded-full ${
              isPending
                ? "bg-[#D97706]"
                : approval.status === "APPROVED"
                  ? "bg-[#059669]"
                  : "bg-[#A1A1AA]"
            }`}
          />
          <h3 className="text-sm font-semibold text-[#09090B]">{approval.title}</h3>
        </div>
        <div className="flex items-center gap-2">
          {isPending && (
            <button
              type="button"
              onClick={() => setEditing(!editing)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#52525B] transition hover:bg-[#F4F5F7] hover:text-[#09090B]"
            >
              <Pencil className="h-3 w-3" />
              {editing ? "Selesai edit" : "Edit draf"}
            </button>
          )}
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
              isPending
                ? "bg-[#FEF3C7] text-[#92400E]"
                : approval.status === "APPROVED"
                  ? "bg-[#ECFDF3] text-[#027A48]"
                  : "bg-[#F4F5F7] text-[#71717A]"
            }`}
          >
            {isPending ? "Menunggu" : approval.status === "APPROVED" ? "Disetujui" : "Ditolak"}
          </span>
        </div>
      </div>

      <div className="mt-3.5">
        {approval.actionType === "LOCK_TEAM" && (
          <LockTeamPreview
            payload={teamPayload}
            editing={editing}
            teamName={editTeamName}
            competitionName={editCompName}
            onChangeTeamName={setEditTeamName}
            onChangeCompName={setEditCompName}
          />
        )}
        {approval.actionType === "SCHEDULE_MENTORSHIP" && (
          <MentorshipPreview
            payload={mentorPayload}
            editing={editing}
            topic={editTopic}
            agenda={editAgenda}
            scheduledAt={editSlot}
            onChangeTopic={setEditTopic}
            onChangeAgenda={setEditAgenda}
            onChangeSlot={setEditSlot}
          />
        )}
        {approval.actionType === "SAVE_MILESTONES" && (
          <MilestonesPreview
            payload={msPayload}
            editing={editing}
            competitionName={editCompName}
            milestones={editMilestones}
            onChangeCompName={setEditCompName}
            onChangeMilestones={setEditMilestones}
          />
        )}
      </div>

      {!isPending && approval.decisionNote && (
        <p className="mt-3 text-xs text-[#52525B]">
          Catatan: <span className="text-[#09090B]">{approval.decisionNote}</span>
        </p>
      )}

      {isPending && (
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <Input
            value={decisionNote}
            onChange={(e) => setDecisionNote(e.target.value)}
            placeholder="Tambahkan catatan keputusan (opsional)..."
            className="h-8.5 border-[#E4E4E7] bg-[#FAFAFB] text-xs sm:flex-1"
          />
          <div className="flex items-center justify-end gap-2">
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => void onDecide(approval.id, "REJECTED", { note: decisionNote })}
              className="h-8.5 gap-1 text-xs font-medium text-[#71717A] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
            >
              <X className="h-3.5 w-3.5" />
              Tolak
            </Button>
            <Button
              size="sm"
              disabled={busy}
              onClick={() =>
                void onDecide(approval.id, "APPROVED", {
                  note: decisionNote,
                  overrides: buildOverrides(),
                })
              }
              className="h-8.5 gap-1.5 rounded-full bg-[#0071E3] px-4 text-xs font-medium text-white hover:bg-[#0077ED]"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              {editing ? "Simpan & Approve" : "Approve"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function LockTeamPreview({
  payload,
  editing,
  teamName,
  competitionName,
  onChangeTeamName,
  onChangeCompName,
}: {
  payload: LockTeamPayload;
  editing: boolean;
  teamName: string;
  competitionName: string;
  onChangeTeamName: (v: string) => void;
  onChangeCompName: (v: string) => void;
}) {
  const members = payload.members ?? [];
  const avgMatch =
    members.length > 0
      ? Math.round(members.reduce((s, m) => s + (m.matchScore ?? 0), 0) / members.length)
      : 0;

  return (
    <div className="space-y-3 text-xs">
      {editing ? (
        <div className="grid gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-[11px] text-[#52525B]">Nama Tim</Label>
            <Input
              value={teamName}
              onChange={(e) => onChangeTeamName(e.target.value)}
              className="h-8 bg-white text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-[#52525B]">Kompetisi</Label>
            <Input
              value={competitionName}
              onChange={(e) => onChangeCompName(e.target.value)}
              className="h-8 bg-white text-xs"
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[#52525B]">
          <span>
            Kompetisi: <strong className="font-medium text-[#09090B]">{payload.competitionName}</strong>
          </span>
          <span className="font-medium text-[#059669] tabular-nums">
            Komposisi 3H seimbang · {avgMatch}% kecocokan
          </span>
        </div>
      )}

      <div className="divide-y divide-[#ECEEF2] rounded-lg border border-[#ECEEF2]">
        {members.map((m) => (
          <div
            key={m.userId}
            className="flex flex-col justify-between gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                    ROLE_PILL[m.role3h] ?? "bg-[#F4F5F7]"
                  }`}
                >
                  {m.role3h}
                </span>
                <span className="font-medium text-[#09090B]">{m.fullName}</span>
                <span className="hidden text-[#A1A1AA] sm:inline">·</span>
                <span className="hidden truncate text-[#71717A] sm:inline">
                  {m.university ?? "Mahasiswa"}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#71717A]">{m.matchReason}</p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              {Array.isArray(m.skills) && m.skills[0] && (
                <span className="hidden rounded bg-[#F4F5F7] px-2 py-0.5 text-[10px] text-[#52525B] md:inline">
                  {m.skills[0].name} ({m.skills[0].score})
                </span>
              )}
              <span className="font-mono text-xs font-semibold text-[#09090B] tabular-nums">
                {m.matchScore}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MentorshipPreview({
  payload,
  editing,
  topic,
  agenda,
  scheduledAt,
  onChangeTopic,
  onChangeAgenda,
  onChangeSlot,
}: {
  payload: ScheduleMentorshipPayload;
  editing: boolean;
  topic: string;
  agenda: string;
  scheduledAt: string;
  onChangeTopic: (v: string) => void;
  onChangeAgenda: (v: string) => void;
  onChangeSlot: (v: string) => void;
}) {
  const slots =
    Array.isArray(payload.availableSlots) && payload.availableSlots.length > 0
      ? payload.availableSlots
      : [payload.scheduledAt];

  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium text-[#09090B]">{payload.mentorName}</p>
          <p className="text-[11px] text-[#71717A]">
            {payload.mentorTitle} · {payload.mentorOrganization}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-md bg-[#F4F5F7] px-2.5 py-1 text-[11px] font-medium text-[#09090B] tabular-nums">
          <Calendar className="h-3.5 w-3.5 text-[#71717A]" />
          {formatDateID(editing ? scheduledAt : payload.scheduledAt)} WIB
        </span>
      </div>

      {editing ? (
        <div className="space-y-2.5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3">
          <div className="space-y-1">
            <Label className="text-[11px] text-[#52525B]">Slot Tersedia</Label>
            <select
              value={scheduledAt}
              onChange={(e) => onChangeSlot(e.target.value)}
              className="flex h-8 w-full rounded-md border border-[#D4D4D8] bg-white px-2 text-xs"
            >
              {slots.map((s) => (
                <option key={s} value={s}>
                  {formatDateID(s)} WIB
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-[#52525B]">Topik</Label>
            <Input
              value={topic}
              onChange={(e) => onChangeTopic(e.target.value)}
              className="h-8 bg-white text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-[#52525B]">Agenda</Label>
            <Textarea
              rows={2}
              value={agenda}
              onChange={(e) => onChangeAgenda(e.target.value)}
              className="resize-none bg-white text-xs"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-1 text-[#52525B]">
          <p>
            <strong className="font-medium text-[#09090B]">{payload.topic}</strong> — {payload.agenda}
          </p>
        </div>
      )}

      <p className="text-[11px] text-[#71717A]">
        Setelah Anda setujui, permintaan dikirim ke Portal Mentor untuk membuat ruang Jitsi Meet dan
        3 pengingat otomatis.
      </p>
    </div>
  );
}

function MilestonesPreview({
  payload,
  editing,
  competitionName,
  milestones,
  onChangeCompName,
  onChangeMilestones,
}: {
  payload: SaveMilestonesPayload;
  editing: boolean;
  competitionName: string;
  milestones: SaveMilestonesPayload["milestones"];
  onChangeCompName: (v: string) => void;
  onChangeMilestones: (m: SaveMilestonesPayload["milestones"]) => void;
}) {
  const list = editing ? milestones : (payload.milestones ?? []);

  return (
    <div className="space-y-2.5 text-xs">
      {editing ? (
        <div className="space-y-1">
          <Label className="text-[11px] text-[#52525B]">Nama Kompetisi</Label>
          <Input
            value={competitionName}
            onChange={(e) => onChangeCompName(e.target.value)}
            className="h-8 bg-white text-xs"
          />
        </div>
      ) : (
        <p className="text-[#52525B]">
          Kompetisi: <strong className="font-medium text-[#09090B]">{payload.competitionName}</strong>{" "}
          · Target akhir{" "}
          <span className="font-medium text-[#09090B] tabular-nums">
            {new Date(payload.finalDeadline).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
        </p>
      )}

      <ol className="divide-y divide-[#ECEEF2] rounded-lg border border-[#ECEEF2]">
        {list.map((ms, i) => (
          <li
            key={i}
            className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
          >
            {editing ? (
              <>
                <Input
                  value={ms.title}
                  onChange={(e) => {
                    const next = [...milestones];
                    next[i] = { ...next[i], title: e.target.value };
                    onChangeMilestones(next);
                  }}
                  className="h-7.5 bg-white text-xs sm:flex-1"
                />
                <Input
                  type="date"
                  value={toDateInputValue(ms.dueDate)}
                  onChange={(e) => {
                    const next = [...milestones];
                    next[i] = {
                      ...next[i],
                      dueDate: new Date(`${e.target.value}T16:59:00.000Z`).toISOString(),
                    };
                    onChangeMilestones(next);
                  }}
                  className="h-7.5 bg-white font-mono text-xs sm:w-36"
                />
              </>
            ) : (
              <>
                <div className="min-w-0">
                  <p className="font-medium text-[#09090B]">{ms.title}</p>
                  <p className="text-[11px] text-[#71717A]">{ms.description}</p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-[#71717A] tabular-nums">
                  {new Date(ms.dueDate).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
