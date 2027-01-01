"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CalendarPlus,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Star,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSessionJoinState } from "@/lib/jitsi";
import {
  JitsiRoomModal,
  ReminderTimeline,
  type SessionReminderItem,
} from "@/components/jitsi-room-modal";

interface SessionItem {
  id: string;
  topic: string;
  agenda: string | null;
  scheduledAt: string;
  durationMinutes: number;
  jitsiRoomUrl: string | null;
  status: string;
  mentorNote: string | null;
  team: { id: string; name: string };
  mentor: {
    id: string;
    title: string | null;
    organization: string | null;
    user: { fullName: string; email: string };
  };
  materials: Array<{
    id: string;
    title: string;
    fileUrl: string;
    description: string | null;
  }>;
  reminders?: SessionReminderItem[];
}

interface MentorDirectoryItem {
  mentorId: string;
  fullName: string;
  title: string | null;
  organization: string | null;
  bio: string;
  expertiseTags: string[];
  rating: number;
  sessionDurationMinutes: number;
  availableSlots: string[];
}

interface TeamOption {
  id: string;
  name: string;
}

function formatWIB(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  });
}

export function MentoringClient() {
  const [tab, setTab] = useState<"sessions" | "directory">("sessions");
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [mentors, setMentors] = useState<MentorDirectoryItem[]>([]);
  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [bookingMentorId, setBookingMentorId] = useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string>("");
  const [topic, setTopic] = useState("");
  const [selectedSlot, setSelectedSlot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [activeJitsi, setActiveJitsi] = useState<{ url: string; topic: string } | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [sRes, mRes, tRes] = await Promise.all([
        fetch("/api/sessions", { cache: "no-store" }),
        fetch("/api/mentors", { cache: "no-store" }),
        fetch("/api/teams", { cache: "no-store" }),
      ]);
      if (sRes.ok) {
        const d = (await sRes.json()) as { sessions: SessionItem[] };
        setSessions(d.sessions ?? []);
      }
      if (mRes.ok) {
        const d = (await mRes.json()) as { mentors: MentorDirectoryItem[] };
        setMentors(d.mentors ?? []);
      }
      if (tRes.ok) {
        const d = (await tRes.json()) as { teams: TeamOption[] };
        const list = d.teams ?? [];
        setTeams(list);
        if (list[0] && !selectedTeamId) setSelectedTeamId(list[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedTeamId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleBook = async (e: React.FormEvent, mentorId: string) => {
    e.preventDefault();
    if (!selectedTeamId) {
      toast.error("Anda perlu memiliki minimal 1 tim terlebih dahulu (buat lewat Agentic Desk).");
      return;
    }
    setSubmitting(true);
    try {
      const fallbackDate = new Date();
      fallbackDate.setDate(fallbackDate.getDate() + 2);
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId: selectedTeamId,
          mentorId,
          topic: topic || "Konsultasi strategi kompetisi 3H",
          scheduledAt: selectedSlot || fallbackDate.toISOString(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Gagal mengajukan sesi.");
        return;
      }
      toast.success("Permintaan sesi diajukan. Menunggu persetujuan Mentor.");
      setBookingMentorId(null);
      setTopic("");
      setTab("sessions");
      await loadAll();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      {/* Header + Tabs */}
      <div className="border-b border-[#E5E7EB] px-6 pt-3">
        <div className="pb-3">
          <h1 className="text-[15px] font-semibold tracking-[-0.015em] text-[#09090B]">
            Mentoring &amp; Jitsi Meet
          </h1>
          <p className="text-xs text-[#71717A]">
            Ruang Jitsi Meet, kalender .ics, dan 3 pengingat otomatis aktif setelah mentor
            menyetujui sesi.
          </p>
        </div>

        <div className="flex gap-6">
          <button
            type="button"
            onClick={() => setTab("sessions")}
            className={`relative pb-2.5 text-[13px] font-medium transition ${
              tab === "sessions" ? "text-[#09090B]" : "text-[#71717A] hover:text-[#09090B]"
            }`}
          >
            Sesi Mentoring ({sessions.length})
            {tab === "sessions" && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#09090B]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab("directory")}
            className={`relative pb-2.5 text-[13px] font-medium transition ${
              tab === "directory" ? "text-[#09090B]" : "text-[#71717A] hover:text-[#09090B]"
            }`}
          >
            Direktori Mentor ({mentors.length})
            {tab === "directory" && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#09090B]" />
            )}
          </button>
        </div>
      </div>

      {tab === "sessions" ? (
        <div className="divide-y divide-[#ECEEF2]">
          {loading ? (
            <p className="p-6 text-xs text-[#71717A]">Memuat jadwal sesi...</p>
          ) : sessions.length === 0 ? (
            <p className="px-6 py-16 text-center text-sm text-[#71717A]">
              Belum ada sesi mentoring. Ajukan melalui <strong>Agentic Desk</strong> atau tab{" "}
              <strong>Direktori Mentor</strong>.
            </p>
          ) : (
            sessions.map((s) => {
              const joinState = getSessionJoinState(s.scheduledAt, s.durationMinutes);
              return (
                <div key={s.id} className="space-y-3 px-6 py-5 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#09090B]">{s.topic}</h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            s.status === "SCHEDULED"
                              ? "bg-[#ECFDF3] text-[#027A48]"
                              : s.status === "PENDING_APPROVAL"
                                ? "bg-[#FEF3C7] text-[#92400E]"
                                : "bg-[#F4F5F7] text-[#71717A]"
                          }`}
                        >
                          {s.status === "SCHEDULED"
                            ? "Terjadwal"
                            : s.status === "PENDING_APPROVAL"
                              ? "Menunggu Mentor"
                              : s.status}
                        </span>
                      </div>
                      <p className="mt-1 text-[#52525B]">
                        Mentor <strong className="font-medium text-[#09090B]">{s.mentor.user.fullName}</strong>{" "}
                        ({s.mentor.title}) · Tim{" "}
                        <strong className="font-medium text-[#09090B]">{s.team.name}</strong>
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-4 text-[11px] text-[#71717A] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatWIB(s.scheduledAt)} WIB
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {s.durationMinutes} menit
                        </span>
                      </div>
                    </div>

                    {s.jitsiRoomUrl && (
                      <div className="flex items-center gap-2">
                        <a href={`/api/sessions/${s.id}/ics`}>
                          <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                            <Download className="h-3.5 w-3.5" />
                            .ics
                          </Button>
                        </a>
                        <Button
                          size="sm"
                          onClick={() => setActiveJitsi({ url: s.jitsiRoomUrl!, topic: s.topic })}
                          className="h-8 gap-1.5 rounded-full bg-[#0071E3] px-3.5 text-xs font-medium text-white hover:bg-[#0077ED]"
                          title={joinState.reason}
                        >
                          <Video className="h-3.5 w-3.5" />
                          {joinState.canJoin ? "Masuk Sesi" : "Buka Jitsi"}
                        </Button>
                      </div>
                    )}
                  </div>

                  {s.agenda && <p className="text-[#52525B]">Agenda: {s.agenda}</p>}
                  {s.mentorNote && (
                    <p className="text-[#52525B]">
                      Catatan mentor: <span className="text-[#09090B]">{s.mentorNote}</span>
                    </p>
                  )}

                  {s.jitsiRoomUrl ? (
                    <div className="space-y-1.5">
                      <p className="font-mono text-[11px] text-[#71717A]">{s.jitsiRoomUrl}</p>
                      <ReminderTimeline reminders={s.reminders} />
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#92400E]">
                      Menunggu persetujuan mentor. Ruang Jitsi Meet dan pengingat otomatis akan
                      dibuat setelah disetujui.
                    </p>
                  )}

                  {s.materials.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-[11px] font-medium text-[#71717A]">Materi:</span>
                      {s.materials.map((mat) => (
                        <a
                          key={mat.id}
                          href={mat.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#FAFAFB] px-2.5 py-1 text-[11px] font-medium text-[#09090B] hover:border-[#0052FF] hover:text-[#0052FF]"
                        >
                          <FileText className="h-3 w-3" />
                          {mat.title}
                          <ExternalLink className="h-3 w-3 text-[#A1A1AA]" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="grid divide-y divide-[#ECEEF2] md:grid-cols-2 md:divide-x">
          {mentors.map((m) => (
            <div key={m.mentorId} className="space-y-3 p-6 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#09090B]">{m.fullName}</h3>
                  <p className="text-[#71717A]">
                    {m.title} · {m.organization}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-xs font-medium text-[#09090B]">
                  <Star className="h-3.5 w-3.5 fill-[#09090B] text-[#09090B]" />
                  {m.rating.toFixed(1)}
                </span>
              </div>

              <p className="leading-relaxed text-[#52525B]">{m.bio}</p>

              <div className="flex flex-wrap gap-1.5">
                {m.expertiseTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded bg-[#F4F5F7] px-2 py-0.5 text-[11px] text-[#52525B]"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              {bookingMentorId === m.mentorId ? (
                <form
                  onSubmit={(e) => handleBook(e, m.mentorId)}
                  className="space-y-2.5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3.5"
                >
                  <div className="space-y-1">
                    <Label className="text-[11px]">Tim</Label>
                    <select
                      value={selectedTeamId}
                      onChange={(e) => setSelectedTeamId(e.target.value)}
                      className="flex h-8 w-full rounded-md border border-[#D4D4D8] bg-white px-2 text-xs"
                      required
                    >
                      {teams.length === 0 ? (
                        <option value="">Belum ada tim</option>
                      ) : (
                        teams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Topik</Label>
                    <Input
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="Validasi model bisnis & pitch deck"
                      className="h-8 bg-white text-xs"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Slot Kosong</Label>
                    <select
                      value={selectedSlot}
                      onChange={(e) => setSelectedSlot(e.target.value)}
                      className="flex h-8 w-full rounded-md border border-[#D4D4D8] bg-white px-2 text-xs"
                    >
                      {m.availableSlots.map((slot) => (
                        <option key={slot} value={slot}>
                          {formatWIB(slot)} WIB
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setBookingMentorId(null)}
                      className="h-8 text-xs"
                    >
                      Batal
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={submitting}
                      className="h-8 rounded-full bg-[#0071E3] px-3.5 text-xs text-white hover:bg-[#0077ED]"
                    >
                      {submitting ? "Mengajukan..." : "Ajukan Sesi"}
                    </Button>
                  </div>
                </form>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1.5 text-xs"
                  onClick={() => {
                    setBookingMentorId(m.mentorId);
                    setSelectedSlot(m.availableSlots[0] ?? "");
                  }}
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  Ajukan sesi ({m.availableSlots.length} slot tersedia)
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      <JitsiRoomModal
        roomUrl={activeJitsi?.url ?? null}
        topic={activeJitsi?.topic ?? "Sesi Mentoring"}
        onClose={() => setActiveJitsi(null)}
      />
    </div>
  );
}
