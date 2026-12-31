"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bot,
  Calendar,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  Flag,
  GraduationCap,
  Loader2,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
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

const SAMPLE_PROMPTS = [
  "Bentuk tim 3H untuk lomba Fintech Nasional deadline 20 Februari 2027, carikan mentor bisnis, dan susun jadwal milestone.",
  "Carikan rekan Hacker dan Hipster untuk Hackathon AgriTech deadline 15 Maret 2027 serta jadwalkan sesi mentoring agritech.",
  "Bentuk tim 3H untuk kompetisi AI & Data Science deadline 30 Maret 2027, carikan mentor machine learning, dan buat timeline milestone.",
];

const ROLE_BADGE_STYLE: Record<string, string> = {
  HACKER: "bg-sky-100 text-sky-800 border-sky-200",
  HIPSTER: "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200",
  HUSTLER: "bg-amber-100 text-amber-800 border-amber-200",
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

export function CommandCenter({ userName, role3h }: { userName: string; role3h?: string }) {
  const [prompt, setPrompt] = useState(SAMPLE_PROMPTS[0]);
  const [running, setRunning] = useState(false);

  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [runStatus, setRunStatus] = useState<string>("IDLE");
  const [runModel, setRunModel] = useState<string>("");
  const [usedFallback, setUsedFallback] = useState(false);
  const [planSteps, setPlanSteps] = useState<PlanStep[]>([]);
  const [toolLogs, setToolLogs] = useState<ToolLogEntry[]>([]);
  const [approvals, setApprovals] = useState<SerializedApproval[]>([]);
  const [finalSummary, setFinalSummary] = useState<string>("");

  const [decidingId, setDecidingId] = useState<string | null>(null);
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
        // Jika belum ada run aktif di state, muat run terakhir yang masih AWAITING_APPROVAL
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

      toast.success("Agen selesai mengeksekusi tool — menunggu persetujuan Anda di Approval Gate.");
      await loadWorkspaceData();
    } catch {
      toast.error("Koneksi stream agen terputus.");
      setRunStatus("FAILED");
    } finally {
      setRunning(false);
    }
  };

  const handleDecision = async (approvalId: string, decision: "APPROVED" | "REJECTED") => {
    setDecidingId(approvalId);
    try {
      const res = await fetch(`/api/approvals/${approvalId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const data = (await res.json()) as { error?: string; createdResource?: { type?: string } };
      if (!res.ok) {
        toast.error(data.error ?? "Gagal memproses keputusan.");
        return;
      }

      setApprovals((prev) =>
        prev.map((a) =>
          a.id === approvalId ? { ...a, status: decision, decidedAt: new Date().toISOString() } : a,
        ),
      );

      if (decision === "APPROVED") {
        const resType = data.createdResource?.type;
        if (resType === "team") {
          toast.success("Tim 3H berhasil dikunci & undangan dikirim ke kandidat!");
        } else if (resType === "mentorship_session") {
          toast.success(
            "Permintaan mentoring terkirim ke Mentor! Switch ke Akun Mentor untuk menyetujui & membuat ruang Jitsi Meet.",
          );
        } else if (resType === "milestones") {
          toast.success("Timeline milestone disimpan ke Milestone Tracker beserta pengingat otomatis!");
        } else {
          toast.success("Usulan disetujui!");
        }
      } else {
        toast.info("Usulan ditolak — tidak ada perubahan permanen yang disimpan.");
      }

      // Refresh data tim & status run
      await loadWorkspaceData();
      setApprovals((current) => {
        const stillPending = current.some((a) => a.status === "PENDING");
        if (!stillPending) setRunStatus("COMPLETED");
        return current;
      });
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setDecidingId(null);
    }
  };

  const pendingCount = approvals.filter((a) => a.status === "PENDING").length;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2">
            <Badge className="bg-indigo-600 text-white hover:bg-indigo-600">
              Agentic Command Center
            </Badge>
            {role3h && (
              <Badge variant="outline" className={ROLE_BADGE_STYLE[role3h] ?? ""}>
                Peran Anda: {role3h}
              </Badge>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Halo, {userName}
          </h1>
          <p className="text-sm text-slate-600">
            Berikan instruksi tingkat tinggi. Agen akan memecah tugas, mengeksekusi Tool Calling ke
            PostgreSQL, dan berhenti di <strong>Human-in-the-Loop Approval Gate</strong> sebelum
            melakukan perubahan permanen.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/onboarding">
            <Button variant="outline" size="sm">
              Profil &amp; Validasi 3H
            </Button>
          </Link>
          <Link href="/mentoring">
            <Button variant="outline" size="sm">
              Mentoring &amp; Jitsi
            </Button>
          </Link>
        </div>
      </div>

      {/* Prompt Input Card */}
      <Card className="border-indigo-200 bg-white shadow-sm">
        <CardContent className="pt-5">
          <form onSubmit={handleRunAgent} className="space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="agent-prompt" className="text-sm font-semibold text-slate-900">
                Instruksi untuk CoMatch AI Agent
              </label>
              <span className="text-xs text-slate-500">
                Mendukung: Matchmaking 3H · Pencarian Mentor · Penyusunan Milestone
              </span>
            </div>
            <Textarea
              id="agent-prompt"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Contoh: Bentuk tim 3H untuk lomba Fintech Nasional deadline 20 Februari 2027, carikan mentor bisnis, dan susun jadwal milestone..."
              className="resize-none text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_PROMPTS.map((sample, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPrompt(sample)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    <Sparkles className="mr-1 inline h-3 w-3 text-indigo-500" />
                    Contoh {idx + 1}
                  </button>
                ))}
              </div>
              <Button
                type="submit"
                disabled={running || !prompt.trim()}
                className="gap-2 bg-indigo-600 hover:bg-indigo-700"
              >
                {running ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Agen Sedang Bekerja...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Jalankan Agentic Workflow
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Main Split: Live Agentic Trace (Left) + HITL Approval Gate (Right) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT: Visible Agentic Execution Trace UI */}
        <Card className="border-slate-200 lg:col-span-5">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Terminal className="h-4 w-4 text-indigo-600" />
                Live Agentic Execution Trace
              </CardTitle>
              <Badge
                variant={
                  runStatus === "AWAITING_APPROVAL"
                    ? "default"
                    : runStatus === "COMPLETED"
                      ? "secondary"
                      : "outline"
                }
                className={
                  runStatus === "AWAITING_APPROVAL"
                    ? "bg-amber-500 text-white hover:bg-amber-500"
                    : runStatus === "RUNNING"
                      ? "bg-indigo-600 text-white"
                      : ""
                }
              >
                {runStatus === "AWAITING_APPROVAL"
                  ? "AWAITING HUMAN APPROVAL"
                  : runStatus}
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Transparansi penuh: Task Decomposition, Tool Calling ke PostgreSQL, dan titik jeda
              HITL.
              {runModel && (
                <span className="mt-1 block font-mono text-[11px] text-slate-500">
                  Engine: {runModel} {usedFallback ? "(Deterministic Fallback Aktif)" : "(SnifoxAI)"}
                </span>
              )}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Plan Steps */}
            {planSteps.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  1. Task Decomposition (Rencana Agen)
                </p>
                <div className="space-y-1.5">
                  {planSteps.map((step) => (
                    <div
                      key={step.id}
                      className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5"
                    >
                      <div className="mt-0.5 shrink-0">
                        {step.status === "done" && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        )}
                        {step.status === "running" && (
                          <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                        )}
                        {step.status === "awaiting_approval" && (
                          <ShieldAlert className="h-4 w-4 text-amber-600" />
                        )}
                        {step.status === "pending" && <Clock className="h-4 w-4 text-slate-400" />}
                        {step.status === "failed" && <XCircle className="h-4 w-4 text-rose-600" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-900">{step.title}</p>
                        <p className="text-[11px] text-slate-600">{step.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                <Bot className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                Klik <strong>Jalankan Agentic Workflow</strong> di atas untuk melihat penalaran dan
                eksekusi tool secara live.
              </div>
            )}

            {/* Tool Calling Logs */}
            {toolLogs.length > 0 && (
              <div className="space-y-2">
                <Separator />
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  2. Tool Calling Execution Log ({toolLogs.length})
                </p>
                <div className="max-h-[380px] space-y-2 overflow-y-auto pr-1">
                  {toolLogs.map((log) => (
                    <div
                      key={log.id}
                      className={`rounded-lg border p-2.5 text-xs ${
                        log.kind === "approval_gate"
                          ? "border-amber-300 bg-amber-50"
                          : log.kind === "tool_call"
                            ? "border-indigo-200 bg-indigo-50/50"
                            : log.kind === "tool_result"
                              ? "border-emerald-200 bg-emerald-50/50"
                              : log.kind === "error"
                                ? "border-rose-200 bg-rose-50"
                                : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold">
                          {log.kind === "tool_call" && <Cpu className="h-3.5 w-3.5 text-indigo-600" />}
                          {log.kind === "tool_result" && (
                            <Database className="h-3.5 w-3.5 text-emerald-600" />
                          )}
                          {log.kind === "approval_gate" && (
                            <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                          )}
                          {log.kind === "thought" && <Bot className="h-3.5 w-3.5 text-slate-600" />}
                          {log.kind === "error" && (
                            <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                          )}
                          {log.tool ?? log.kind.toUpperCase()}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {new Date(log.at).toLocaleTimeString("id-ID")}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-700">{log.summary}</p>
                      {log.args && (
                        <pre className="mt-1.5 overflow-x-auto rounded bg-slate-900 p-2 font-mono text-[10px] text-slate-100">
                          {JSON.stringify(log.args, null, 2)}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* RIGHT: Human-in-the-Loop (HITL) Approval Gate Cards */}
        <Card className="border-slate-200 lg:col-span-7">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Human-in-the-Loop (HITL) Approval Gate
              </CardTitle>
              {pendingCount > 0 && (
                <Badge className="bg-amber-500 text-white hover:bg-amber-500">
                  {pendingCount} Menunggu Persetujuan
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs">
              Agen <strong>dilarang</strong> mengunci tim, membuat ruang Jitsi, atau menyimpan
              milestone tanpa tombol <strong>Approve</strong> dari Anda.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {finalSummary && (
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 text-xs text-indigo-950">
                <strong className="block font-semibold">Ringkasan Agen:</strong>
                <p className="mt-0.5 leading-relaxed">{finalSummary.replace(/\*\*/g, "")}</p>
              </div>
            )}

            {approvals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
                <ShieldCheck className="mx-auto mb-2 h-10 w-10 text-slate-300" />
                Belum ada draf aksi yang menunggu persetujuan. Jalankan instruksi di atas untuk
                menghasilkan rekomendasi tim 3H, mentor, dan milestone.
              </div>
            ) : (
              <div className="space-y-4">
                {approvals.map((approval) => (
                  <ApprovalCard
                    key={approval.id}
                    approval={approval}
                    busy={decidingId === approval.id}
                    onDecide={handleDecision}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom: Active Teams & Previous Agent Runs */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="border-slate-200 lg:col-span-7">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-indigo-600" />
              Tim 3H Anda ({teams.length})
            </CardTitle>
            <CardDescription className="text-xs">
              Tim yang telah disetujui dan dikunci melalui Approval Gate.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {teams.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                Belum ada tim terkunci. Jalankan agen lalu tekan Approve pada kartu Tim 3H.
              </p>
            ) : (
              <div className="space-y-3">
                {teams.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-semibold text-slate-900">{t.name}</h4>
                        <p className="text-xs text-slate-600">{t.competitionName}</p>
                      </div>
                      <Badge variant="secondary">{t.status}</Badge>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {t.members.map((m) => (
                        <span
                          key={m.id}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                            ROLE_BADGE_STYLE[m.assignedRole3h] ?? "bg-slate-100"
                          }`}
                        >
                          {m.assignedRole3h}: {m.user.fullName}
                          {m.matchScore ? ` (${m.matchScore}%)` : ""}
                        </span>
                      ))}
                    </div>
                    <div className="mt-2.5 flex items-center gap-4 text-[11px] text-slate-500">
                      <span>{t._count.sessions} sesi mentoring</span>
                      <span>{t._count.milestones} milestone aktif</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200 lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4 text-slate-600" />
              Riwayat Eksekusi Agen ({history.length})
            </CardTitle>
            <CardDescription className="text-xs">
              Klik salah satu riwayat untuk meninjau ulang trace &amp; approval-nya.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {history.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">Belum ada riwayat.</p>
            ) : (
              history.slice(0, 5).map((run) => (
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
                  }}
                  className={`w-full rounded-lg border p-2.5 text-left transition ${
                    activeRunId === run.id
                      ? "border-indigo-300 bg-indigo-50/50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="line-clamp-1 text-xs font-medium text-slate-900">
                      {run.prompt}
                    </span>
                    <Badge variant="outline" className="shrink-0 text-[10px]">
                      {run.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {formatDateID(run.createdAt)} · {run.approvals.length} approval
                  </p>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ApprovalCard({
  approval,
  busy,
  onDecide,
}: {
  approval: SerializedApproval;
  busy: boolean;
  onDecide: (id: string, decision: "APPROVED" | "REJECTED") => void;
}) {
  const isPending = approval.status === "PENDING";

  return (
    <div
      className={`rounded-xl border p-4 transition ${
        isPending
          ? "border-amber-300 bg-amber-50/30 shadow-xs"
          : approval.status === "APPROVED"
            ? "border-emerald-200 bg-emerald-50/30"
            : "border-slate-200 bg-slate-50/60 opacity-75"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          {approval.actionType === "LOCK_TEAM" && <Users className="h-4 w-4 text-indigo-600" />}
          {approval.actionType === "SCHEDULE_MENTORSHIP" && (
            <GraduationCap className="h-4 w-4 text-violet-600" />
          )}
          {approval.actionType === "SAVE_MILESTONES" && <Flag className="h-4 w-4 text-emerald-600" />}
          <h4 className="text-sm font-semibold text-slate-900">{approval.title}</h4>
        </div>
        <Badge
          className={
            isPending
              ? "bg-amber-500 text-white hover:bg-amber-500"
              : approval.status === "APPROVED"
                ? "bg-emerald-600 text-white hover:bg-emerald-600"
                : "bg-slate-400 text-white"
          }
        >
          {approval.status}
        </Badge>
      </div>

      {/* Payload detail sesuai actionType */}
      <div className="mt-3">
        {approval.actionType === "LOCK_TEAM" && (
          <LockTeamPreview payload={approval.payload as LockTeamPayload} />
        )}
        {approval.actionType === "SCHEDULE_MENTORSHIP" && (
          <MentorshipPreview payload={approval.payload as ScheduleMentorshipPayload} />
        )}
        {approval.actionType === "SAVE_MILESTONES" && (
          <MilestonesPreview payload={approval.payload as SaveMilestonesPayload} />
        )}
      </div>

      {isPending && (
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200/80 pt-3">
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => onDecide(approval.id, "REJECTED")}
            className="gap-1.5 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
          >
            <XCircle className="h-4 w-4" />
            Reject
          </Button>
          <Button
            size="sm"
            disabled={busy}
            onClick={() => onDecide(approval.id, "APPROVED")}
            className="gap-1.5 bg-emerald-600 hover:bg-emerald-700"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            Approve &amp; Eksekusi Permanen
          </Button>
        </div>
      )}
    </div>
  );
}

function LockTeamPreview({ payload }: { payload: LockTeamPayload }) {
  return (
    <div className="space-y-2 text-xs">
      <p className="text-slate-600">
        Lomba: <strong className="text-slate-900">{payload.competitionName}</strong>
      </p>
      <div className="grid gap-2 sm:grid-cols-3">
        {(payload.members ?? []).map((m) => (
          <div key={m.userId} className="rounded-lg border border-slate-200 bg-white p-2.5">
            <div className="flex items-center justify-between gap-1">
              <Badge variant="outline" className={`text-[10px] ${ROLE_BADGE_STYLE[m.role3h] ?? ""}`}>
                {m.role3h}
              </Badge>
              <span className="font-mono text-[11px] font-semibold text-emerald-700">
                {m.matchScore}%
              </span>
            </div>
            <p className="mt-1.5 font-semibold text-slate-900">{m.fullName}</p>
            <p className="text-[11px] text-slate-500">{m.university ?? "Mahasiswa"}</p>
            <p className="mt-1 text-[11px] text-slate-600">{m.matchReason}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function MentorshipPreview({ payload }: { payload: ScheduleMentorshipPayload }) {
  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{payload.mentorName}</p>
          <p className="text-[11px] text-slate-500">
            {payload.mentorTitle} · {payload.mentorOrganization}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-1 font-medium text-violet-800">
          <Calendar className="h-3.5 w-3.5" />
          {formatDateID(payload.scheduledAt)} WIB
        </span>
      </div>
      <p className="text-slate-700">
        <strong>Topik:</strong> {payload.topic}
      </p>
      <p className="text-[11px] text-slate-600">{payload.agenda}</p>
      <p className="text-[11px] text-amber-700">
        Catatan HITL: Menyetujui ini mengirim permintaan ke Mentor. Tautan Jitsi Meet otomatis
        dibuat setelah Mentor menyetujui di Portal Mentor.
      </p>
    </div>
  );
}

function MilestonesPreview({ payload }: { payload: SaveMilestonesPayload }) {
  return (
    <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-3 text-xs">
      <p className="font-medium text-slate-700">
        Kompetisi: <strong>{payload.competitionName}</strong> · Target Akhir:{" "}
        <span className="font-mono">{formatDateID(payload.finalDeadline)}</span>
      </p>
      <ol className="mt-2 space-y-1.5">
        {(payload.milestones ?? []).map((ms, i) => (
          <li
            key={i}
            className="flex items-start justify-between gap-3 rounded-md bg-slate-50 px-2.5 py-1.5"
          >
            <div>
              <span className="font-semibold text-slate-900">
                {i + 1}. {ms.title}
              </span>
              <p className="text-[11px] text-slate-600">{ms.description}</p>
            </div>
            <span className="shrink-0 font-mono text-[11px] text-slate-500">
              {new Date(ms.dueDate).toLocaleDateString("id-ID", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
