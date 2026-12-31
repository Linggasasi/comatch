"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FilePlus2,
  FileText,
  Loader2,
  ShieldCheck,
  Video,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
    loadSessions();
  }, [loadSessions]);

  const handleDecision = async (sessionId: string, decision: "APPROVE" | "REJECT") => {
    setBusyId(sessionId);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const data = (await res.json()) as { error?: string; session?: { jitsiRoomUrl?: string } };
      if (!res.ok) {
        toast.error(data.error ?? "Gagal memproses keputusan.");
        return;
      }

      if (decision === "APPROVE") {
        toast.success(
          `Sesi disetujui! Ruang Jitsi Meet unik, file .ics, dan 3 pengingat otomatis (H-24j/H-1j/H-10m) telah aktif.`,
        );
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
      toast.success("Materi pelatihan berhasil dibagikan ke tim!");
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
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div>
        <Badge className="bg-violet-600 text-white hover:bg-violet-600">
          Portal Mentor · HITL Approval Gate
        </Badge>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Selamat datang, {mentorName}
        </h1>
        <p className="text-sm text-slate-600">
          Tinjau permintaan sesi dari tim mahasiswa. Menekan <strong>Approve</strong> akan otomatis
          membuat tautan <strong>Jitsi Meet</strong> unik, mengirim kalender <code>.ics</code>, dan
          menjadwalkan pengingat H-24j, H-1j, serta H-10m.
        </p>
      </div>

      {/* Inbox Pending Approval */}
      <Card className="border-amber-200 bg-white">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-amber-600" />
              Menunggu Persetujuan Anda ({pending.length})
            </CardTitle>
            {pending.length > 0 && (
              <Badge className="bg-amber-500 text-white hover:bg-amber-500">
                PENDING_APPROVAL
              </Badge>
            )}
          </div>
          <CardDescription className="text-xs">
            Sesi tidak akan terjadwal dan Jitsi room tidak akan dibuat sebelum Anda menyetujuinya.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <p className="text-xs text-slate-500">Memuat permintaan sesi...</p>
          ) : pending.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
              Tidak ada permintaan sesi yang menunggu persetujuan saat ini.
            </p>
          ) : (
            pending.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900">{s.topic}</h4>
                    <p className="text-slate-600">
                      Tim: <strong>{s.team.name}</strong> ({s.team.competitionName})
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-slate-700">
                      <Calendar className="h-3.5 w-3.5 text-indigo-600" />
                      {formatWIB(s.scheduledAt)} WIB · {s.durationMinutes} menit
                    </p>
                    {s.agenda && <p className="mt-1 text-slate-600">Agenda: {s.agenda}</p>}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === s.id}
                      onClick={() => handleDecision(s.id, "REJECT")}
                      className="gap-1.5 text-rose-700 hover:bg-rose-50"
                    >
                      <XCircle className="h-4 w-4" />
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      disabled={busyId === s.id}
                      onClick={() => handleDecision(s.id, "APPROVE")}
                      className="gap-1.5 bg-emerald-600 hover:bg-emerald-700"
                    >
                      {busyId === s.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      Approve &amp; Buat Jitsi Meet
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Scheduled Sessions & Materials */}
      <Card className="border-slate-200">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Video className="h-4 w-4 text-emerald-600" />
            Sesi Terjadwal &amp; Modul Materi ({scheduled.length})
          </CardTitle>
          <CardDescription className="text-xs">
            Masuk ke ruang Jitsi Meet atau unggah materi pelatihan untuk tim bimbingan Anda.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {scheduled.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              Belum ada sesi terjadwal.
            </p>
          ) : (
            scheduled.map((s) => (
              <div key={s.id} className="space-y-3 rounded-xl border border-slate-200 p-4 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold text-slate-900">{s.topic}</h4>
                      <Badge
                        className={
                          s.status === "SCHEDULED"
                            ? "bg-emerald-600 text-white hover:bg-emerald-600"
                            : "bg-slate-200 text-slate-700"
                        }
                      >
                        {s.status}
                      </Badge>
                    </div>
                    <p className="text-slate-600">
                      Tim <strong>{s.team.name}</strong> ·{" "}
                      <Clock className="mr-1 inline h-3 w-3" />
                      {formatWIB(s.scheduledAt)} WIB
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {s.jitsiRoomUrl && (
                      <>
                        <a href={`/api/sessions/${s.id}/ics`}>
                          <Button size="sm" variant="outline" className="gap-1.5">
                            <Download className="h-3.5 w-3.5" />
                            .ics
                          </Button>
                        </a>
                        <a href={s.jitsiRoomUrl} target="_blank" rel="noreferrer">
                          <Button
                            size="sm"
                            className="gap-1.5 bg-emerald-600 hover:bg-emerald-700"
                          >
                            <Video className="h-3.5 w-3.5" />
                            Masuk Sesi (Jitsi)
                          </Button>
                        </a>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setMaterialSessionId(materialSessionId === s.id ? null : s.id)
                      }
                      className="gap-1.5"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Unggah Materi
                    </Button>
                  </div>
                </div>

                {s.jitsiRoomUrl && (
                  <p className="rounded bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-600">
                    Jitsi Room: {s.jitsiRoomUrl}
                  </p>
                )}

                {materialSessionId === s.id && (
                  <form
                    onSubmit={(e) => handleUploadMaterial(e, s.id)}
                    className="grid gap-2.5 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 sm:grid-cols-3"
                  >
                    <div className="space-y-1">
                      <Label className="text-xs">Judul Materi</Label>
                      <Input
                        required
                        value={matTitle}
                        onChange={(e) => setMatTitle(e.target.value)}
                        placeholder="Template Pitch Deck"
                        className="h-8 bg-white text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Tautan Dokumen (URL)</Label>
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
                      <Label className="text-xs">Catatan Singkat</Label>
                      <div className="flex gap-2">
                        <Input
                          value={matDesc}
                          onChange={(e) => setMatDesc(e.target.value)}
                          placeholder="Opsional"
                          className="h-8 bg-white text-xs"
                        />
                        <Button type="submit" size="sm" disabled={uploading}>
                          {uploading ? "..." : "Simpan"}
                        </Button>
                      </div>
                    </div>
                  </form>
                )}

                {s.materials.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {s.materials.map((m) => (
                      <a
                        key={m.id}
                        href={m.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-indigo-700 hover:bg-indigo-50"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        {m.title}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
