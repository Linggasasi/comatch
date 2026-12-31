"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CalendarPlus,
  Clock,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Star,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSessionJoinState } from "@/lib/jitsi";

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
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [mentors, setMentors] = useState<MentorDirectoryItem[]>([]);
  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [bookingMentorId, setBookingMentorId] = useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string>("");
  const [topic, setTopic] = useState("");
  const [selectedSlot, setSelectedSlot] = useState("");
  const [submitting, setSubmitting] = useState(false);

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
    loadAll();
  }, [loadAll]);

  const handleBook = async (e: React.FormEvent, mentorId: string) => {
    e.preventDefault();
    if (!selectedTeamId) {
      toast.error("Anda perlu memiliki minimal 1 tim terlebih dahulu (buat lewat Command Center).");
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
      toast.success("Permintaan sesi diajukan (PENDING_APPROVAL). Menunggu persetujuan Mentor.");
      setBookingMentorId(null);
      setTopic("");
      await loadAll();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div>
        <Badge className="bg-violet-600 text-white hover:bg-violet-600">
          Mentoring + Auto-Jitsi Meet + Kalender .ics
        </Badge>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Bimbingan Mentor &amp; Ruang Sesi Jitsi Meet
        </h1>
        <p className="text-sm text-slate-600">
          Setelah Mentor menekan <strong>Approve</strong>, ruang Jitsi Meet unik otomatis dibuat,
          kalender <code>.ics</code> tersedia, dan tombol <strong>Masuk Sesi</strong> aktif H-10
          menit sebelum mulai.
        </p>
      </div>

      <Tabs defaultValue="sessions">
        <TabsList>
          <TabsTrigger value="sessions">Sesi Mentoring ({sessions.length})</TabsTrigger>
          <TabsTrigger value="directory">Direktori Mentor ({mentors.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="sessions" className="mt-4 space-y-4">
          {loading ? (
            <p className="text-sm text-slate-500">Memuat jadwal sesi...</p>
          ) : sessions.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-slate-500">
                Belum ada sesi mentoring. Gunakan <strong>Command Center</strong> atau tab{" "}
                <strong>Direktori Mentor</strong> untuk mengajukan sesi.
              </CardContent>
            </Card>
          ) : (
            sessions.map((s) => {
              const joinState = getSessionJoinState(s.scheduledAt, s.durationMinutes);
              return (
                <Card key={s.id} className="border-slate-200">
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">{s.topic}</CardTitle>
                        <CardDescription className="text-xs">
                          Mentor: <strong>{s.mentor.user.fullName}</strong> ({s.mentor.title}) ·
                          Tim: <strong>{s.team.name}</strong>
                        </CardDescription>
                      </div>
                      <Badge
                        className={
                          s.status === "SCHEDULED"
                            ? "bg-emerald-600 text-white hover:bg-emerald-600"
                            : s.status === "PENDING_APPROVAL"
                              ? "bg-amber-500 text-white hover:bg-amber-500"
                              : "bg-slate-200 text-slate-700"
                        }
                      >
                        {s.status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <div className="flex flex-wrap items-center gap-4 text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-indigo-600" />
                        {formatWIB(s.scheduledAt)} WIB
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-slate-500" />
                        {s.durationMinutes} menit
                      </span>
                    </div>

                    {s.agenda && <p className="text-slate-600">Agenda: {s.agenda}</p>}

                    {s.jitsiRoomUrl ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-emerald-900">Ruang Jitsi Meet Aktif</p>
                          <p className="truncate font-mono text-[11px] text-emerald-800">
                            {s.jitsiRoomUrl}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-600">{joinState.reason}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <a href={`/api/sessions/${s.id}/ics`}>
                            <Button size="sm" variant="outline" className="gap-1.5">
                              <Download className="h-3.5 w-3.5" />
                              Kalender .ics
                            </Button>
                          </a>
                          <a href={s.jitsiRoomUrl} target="_blank" rel="noreferrer">
                            <Button
                              size="sm"
                              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700"
                              title={joinState.reason}
                            >
                              <Video className="h-3.5 w-3.5" />
                              {joinState.canJoin ? "Masuk Sesi" : "Buka Ruang Jitsi"}
                            </Button>
                          </a>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-2.5 text-amber-900">
                        Menunggu persetujuan Mentor (HITL). Tautan Jitsi Meet &amp; pengingat
                        H-24j/H-1j/H-10m akan otomatis aktif setelah disetujui.
                      </div>
                    )}

                    {/* Materi Sesi */}
                    {s.materials.length > 0 && (
                      <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
                        <p className="font-semibold text-slate-800">
                          Materi Pelatihan dari Mentor ({s.materials.length})
                        </p>
                        <div className="grid gap-1.5 sm:grid-cols-2">
                          {s.materials.map((mat) => (
                            <a
                              key={mat.id}
                              href={mat.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center justify-between rounded-md border border-slate-200 bg-white px-2.5 py-2 hover:border-indigo-300"
                            >
                              <span className="flex items-center gap-1.5 font-medium text-indigo-700">
                                <FileText className="h-3.5 w-3.5 shrink-0" />
                                {mat.title}
                              </span>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="directory" className="mt-4">
          <div className="grid gap-4 md:grid-cols-2">
            {mentors.map((m) => (
              <Card key={m.mentorId} className="border-slate-200">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <GraduationCap className="h-4 w-4 text-violet-600" />
                        {m.fullName}
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {m.title} · {m.organization}
                      </CardDescription>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                      {m.rating.toFixed(1)}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <p className="text-slate-600">{m.bio}</p>
                  <div className="flex flex-wrap gap-1">
                    {m.expertiseTags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-[10px]">
                        {tag}
                      </Badge>
                    ))}
                  </div>

                  {bookingMentorId === m.mentorId ? (
                    <form
                      onSubmit={(e) => handleBook(e, m.mentorId)}
                      className="space-y-2.5 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3"
                    >
                      <div className="space-y-1">
                        <Label className="text-xs">Pilih Tim</Label>
                        <select
                          value={selectedTeamId}
                          onChange={(e) => setSelectedTeamId(e.target.value)}
                          className="flex h-8 w-full rounded-md border border-input bg-white px-2 text-xs"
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
                        <Label className="text-xs">Topik Bimbingan</Label>
                        <Input
                          value={topic}
                          onChange={(e) => setTopic(e.target.value)}
                          placeholder="Contoh: Validasi model bisnis & pitch deck"
                          className="h-8 bg-white text-xs"
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Slot Kosong Tersedia</Label>
                        <select
                          value={selectedSlot}
                          onChange={(e) => setSelectedSlot(e.target.value)}
                          className="flex h-8 w-full rounded-md border border-input bg-white px-2 text-xs"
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
                        >
                          Batal
                        </Button>
                        <Button type="submit" size="sm" disabled={submitting}>
                          {submitting ? "Mengajukan..." : "Ajukan Sesi"}
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full gap-1.5"
                      onClick={() => {
                        setBookingMentorId(m.mentorId);
                        setSelectedSlot(m.availableSlots[0] ?? "");
                      }}
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Ajukan Sesi Bimbingan ({m.availableSlots.length} slot kosong)
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
