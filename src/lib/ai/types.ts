import type { ApprovalActionType, ApprovalStatus, Role3H } from "@prisma/client";

export interface PlanStep {
  id: string;
  title: string;
  description: string;
  status: "pending" | "running" | "done" | "awaiting_approval" | "failed";
}

export type ToolLogKind =
  | "thought"
  | "tool_call"
  | "tool_result"
  | "approval_gate"
  | "error"
  | "final";

export interface ToolLogEntry {
  id: string;
  at: string;
  kind: ToolLogKind;
  tool?: string;
  args?: Record<string, unknown>;
  result?: unknown;
  durationMs?: number;
  summary: string;
}

export interface PortfolioLinkItem {
  type: "github" | "figma" | "behance" | "dribbble" | "proposal" | "pitch_deck" | "other";
  url: string;
  label: string;
}

export interface SkillItem {
  name: string;
  score: number;
}

export interface ValidatedSkillsPayload {
  skills: SkillItem[];
  summary: string;
  strengths: string[];
  gaps: string[];
  validatedBy: string;
  model: string;
}

export interface CandidateMatchItem {
  userId: string;
  fullName: string;
  email: string;
  major: string | null;
  university: string | null;
  role3h: Role3H;
  headline: string | null;
  skillScore: number;
  matchScore: number;
  matchReason: string;
  interests: string[];
  skills: SkillItem[];
}

export interface LockTeamPayload {
  teamName: string;
  competitionName: string;
  competitionCategory: string;
  description: string;
  leaderId: string;
  members: Array<{
    userId: string;
    fullName: string;
    university: string | null;
    major: string | null;
    role3h: Role3H;
    matchScore: number;
    matchReason: string;
    skills: SkillItem[];
  }>;
}

export interface ScheduleMentorshipPayload {
  teamId?: string;
  teamName: string;
  mentorId: string;
  mentorName: string;
  mentorTitle: string | null;
  mentorOrganization: string | null;
  expertiseTags: string[];
  topic: string;
  agenda: string;
  scheduledAt: string; // ISO
  availableSlots?: string[];
  durationMinutes: number;
}

export interface SaveMilestonesPayload {
  teamId?: string;
  teamName: string;
  competitionName: string;
  finalDeadline: string; // ISO
  milestones: Array<{
    title: string;
    description: string;
    dueDate: string; // ISO
    orderIndex: number;
  }>;
}

export interface SerializedApproval {
  id: string;
  agentRunId: string;
  actionType: ApprovalActionType;
  title: string;
  payload: LockTeamPayload | ScheduleMentorshipPayload | SaveMilestonesPayload | Record<string, unknown>;
  status: ApprovalStatus;
  decidedById: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
}

export type AgentStreamEvent =
  | { type: "run_created"; runId: string; model: string; usedFallback: boolean }
  | { type: "plan_updated"; planSteps: PlanStep[] }
  | { type: "log_appended"; entry: ToolLogEntry }
  | { type: "approval_created"; approval: SerializedApproval }
  | {
      type: "run_completed";
      runId: string;
      status: string;
      finalSummary: string;
      usedFallback: boolean;
    }
  | { type: "run_error"; message: string };
