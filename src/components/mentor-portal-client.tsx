"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  Check,
  Clock,
  Download,
  ExternalLink,
  FilePlus2,
  FileText,
  Loader2,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  JitsiRoomModal,
  ReminderTimeline,
  type SessionReminderItem,
} from "@/components/jitsi-room-modal";

interface MentorSessionItem {
  id: string;
  topic: string;
  agenda: string | null;
  scheduledAt: string;
  durationMinutes: number;
  jitsiRoomUrl: string | null;
  status: string;
  mentorNote: string | null;
  team: {
    id: string;
    name: string;
    competitionName: string;
    members: Array<{
      assignedRole3h: string;
      user: { id: string; fullName: string };
    }>;
  };
  materials: Array<{
    id: string;
    title: string;
    fileUrl: string;
    description: string | null;
  }>;
  reminders?: SessionReminderItem[];
}

function formatWIB(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  });
}

export function MentorPortalClient({ mentorName }: { mentorName: string }) {
  const [sessions, setSessions] = useState<MentorSessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notesBySession, setNotesBySession] = useState<Record<string, string>>({});
  const [activeJitsi, setActiveJitsi] = useState<{ url: string; topic: string } | null>(null);

  const [materialSessionId, setMaterialSessionId] = useState<string | null>(null);
  const [matTitle, setMatTitle] = useState("");
  const [matUrl, setMatUrl] = useState("");
  const [matDesc, setMatDesc] = useState("");
  const [uploading, setUploading] = useState(false);

  const loadSessions = useCallback(async () => {
    try {
      const res = await fetch("/api/sessions", { cache: "no-store" });
      if (res.ok) {
        const d = (await res.json()) as { sessions: MentorSessionItem[] };
        setSessions(d.sessions ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const handleDecision = async (sessionId: string, decision: "APPROVE" | "REJECT") => {
    setBusyId(sessionId);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          mentorNote: notesBySession[sessionId]?.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Gagal memproses keputusan.");
        return;
      }

      if (decision === "APPROVE") {
        toast.success("Sesi disetujui. Ruang Jitsi Meet, file .ics, dan 3 pengingat aktif.");
      } else {
        toast.info("Permintaan sesi ditolak.");
      }
      await loadSessions();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setBusyId(null);
    }
  };

  const handleUploadMaterial = async (e: React.FormEvent, sessionId: string) => {
    e.preventDefault();
    setUploading(true);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/materials`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: matTitle,
          fileUrl: matUrl,
          description: matDesc,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Gagal mengunggah materi.");
        return;
      }
      toast.success("Materi pelatihan dibagikan.");
      setMaterialSessionId(null);
      setMatTitle("");
      setMatUrl("");
      setMatDesc("");
      await loadSessions();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setUploading(false);
    }
  };

  const pending = sessions.filter((s) => s.status === "PENDING_APPROVAL");
  const scheduled = sessions.filter((s) => s.status === "SCHEDULED" || s.status === "COMPLETED");

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-6 py-3">
        <div>
          <h1 className="text-[15px] font-semibold tracking-[-0.015em] text-[#09090B]">
            Portal Mentor · {mentorName}
          </h1>
          <p className="text-xs text-[#71717A]">
            Persetujuan mentor otomatis membuat ruang Jitsi Meet unik, mengirim .ics, dan menjadwalkan
            3 pengingat.
          </p>
        </div>
        {pending.length > 0 && (
          <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-medium text-[#92400E]">
            {pending.length} menunggu persetujuan
          </span>
        )}
      </div>

      {/* Section 1: Pending Approval Inbox */}
      <section className="border-b border-[#E5E7EB]">
        <div className="bg-[#FAFAFB] px-6 py-2.5 text-xs font-medium text-[#52525B]">
          Permintaan Masuk ({pending.length})
        </div>
        <div className="divide-y divide-[#ECEEF2]">
          {loading ? (
            <p className="p-6 text-xs text-[#71717A]">Memuat permintaan...</p>
          ) : pending.length === 0 ? (
            <p className="px-6 py-8 text-xs text-[#71717A]">
              Tidak ada permintaan sesi yang menunggu persetujuan.
            </p>
          ) : (
            pending.map((s) => (
              <div key={s.id} className="space-y-3 px-6 py-5 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-[#09090B]">{s.topic}</h3>
                    <p className="text-[#52525B]">
                      Tim <strong className="font-medium text-[#09090B]">{s.team.name}</strong> (
                      {s.team.competitionName})
                    </p>
                    <p className="inline-flex items-center gap-1.5 text-[11px] text-[#71717A] tabular-nums">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatWIB(s.scheduledAt)} WIB · {s.durationMinutes} menit
                    </p>
                    {s.agenda && <p className="text-[#52525B]">Agenda: {s.agenda}</p>}
                  </div>

                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
                    <Input
                      value={notesBySession[s.id] ?? ""}
                      onChange={(e) =>
                        setNotesBySession((prev) => ({ ...prev, [s.id]: e.target.value }))
                      }
                      placeholder="Catatan untuk tim (opsional)..."
                      className="h-8.5 border-[#E4E4E7] bg-[#FAFAFB] text-xs sm:w-64"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId === s.id}
                        onClick={() => handleDecision(s.id, "REJECT")}
                        className="h-8 gap-1 text-xs text-[#71717A] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                      >
                        <X className="h-3.5 w-3.5" />
                        Tolak
                      </Button>
                      <Button
                        size="sm"
                        disabled={busyId === s.id}
                        onClick={() => handleDecision(s.id, "APPROVE")}
                        className="h-8 gap-1.5 rounded-full bg-[#0071E3] px-3.5 text-xs font-medium text-white hover:bg-[#0077ED]"
                      >
                        {busyId === s.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        Approve &amp; Buat Jitsi
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Section 2: Scheduled Sessions */}
      <section>
        <div className="bg-[#FAFAFB] px-6 py-2.5 text-xs font-medium text-[#52525B]">
          Sesi Terjadwal &amp; Materi ({scheduled.length})
        </div>
        <div className="divide-y divide-[#ECEEF2]">
          {scheduled.length === 0 ? (
            <p className="px-6 py-8 text-xs text-[#71717A]">Belum ada sesi terjadwal.</p>
          ) : (
            scheduled.map((s) => (
              <div key={s.id} className="space-y-3 px-6 py-5 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-[#09090B]">{s.topic}</h3>
                      <span className="rounded-full bg-[#ECFDF3] px-2 py-0.5 text-[11px] font-medium text-[#027A48]">
                        {s.status}
                      </span>
                    </div>
                    <p className="mt-1 text-[#52525B] tabular-nums">
                      Tim <strong className="font-medium text-[#09090B]">{s.team.name}</strong> ·{" "}
                      <Clock className="mr-1 inline h-3 w-3 text-[#71717A]" />
                      {formatWIB(s.scheduledAt)} WIB
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {s.jitsiRoomUrl && (
                      <>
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
                        >
                          <Video className="h-3.5 w-3.5" />
                          Masuk Sesi
                        </Button>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setMaterialSessionId(materialSessionId === s.id ? null : s.id)
                      }
                      className="h-8 gap-1.5 text-xs"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Materi
                    </Button>
                  </div>
                </div>

                {s.jitsiRoomUrl && (
                  <div className="space-y-1.5">
                    <p className="font-mono text-[11px] text-[#71717A]">{s.jitsiRoomUrl}</p>
                    <ReminderTimeline reminders={s.reminders} />
                  </div>
                )}

                {materialSessionId === s.id && (
                  <form
                    onSubmit={(e) => handleUploadMaterial(e, s.id)}
                    className="grid gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 sm:grid-cols-3"
                  >
                    <div className="space-y-1">
                      <Label className="text-[11px]">Judul Materi</Label>
                      <Input
                        required
                        value={matTitle}
                        onChange={(e) => setMatTitle(e.target.value)}
                        placeholder="Template Pitch Deck"
                        className="h-8 bg-white text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">URL Dokumen</Label>
                      <Input
                        required
                        type="url"
                        value={matUrl}
                        onChange={(e) => setMatUrl(e.target.value)}
                        placeholder="https://docs.example/materi.pdf"
                        className="h-8 bg-white text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Catatan</Label>
                      <div className="flex gap-2">
                        <Input
                          value={matDesc}
                          onChange={(e) => setMatDesc(e.target.value)}
                          placeholder="Opsional"
                          className="h-8 bg-white text-xs"
                        />
                        <Button
                          type="submit"
                          size="sm"
                          disabled={uploading}
                          className="h-8 bg-[#09090B] text-xs text-white"
                        >
                          {uploading ? "..." : "Simpan"}
                        </Button>
                      </div>
                    </div>
                  </form>
                )}

                {s.materials.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {s.materials.map((m) => (
                      <a
                        key={m.id}
                        href={m.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#FAFAFB] px-2.5 py-1 text-[11px] font-medium text-[#09090B] hover:border-[#0052FF] hover:text-[#0052FF]"
                      >
                        <FileText className="h-3 w-3" />
                        {m.title}
                        <ExternalLink className="h-3 w-3 text-[#A1A1AA]" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      <JitsiRoomModal
        roomUrl={activeJitsi?.url ?? null}
        topic={activeJitsi?.topic ?? "Sesi Mentoring"}
        onClose={() => setActiveJitsi(null)}
      />
    </div>
  );
}
