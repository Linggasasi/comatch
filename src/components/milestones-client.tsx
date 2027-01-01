"use client";

import { useCallback, useEffect, useState } from "react";
import { Calendar, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface MilestoneItem {
  id: string;
  competitionName: string;
  title: string;
  description: string | null;
  dueDate: string;
  status: "TODO" | "IN_PROGRESS" | "DONE";
  team: { id: string; name: string; competitionName: string };
}

interface TeamOption {
  id: string;
  name: string;
  competitionName: string;
}

const COLUMNS: Array<{
  key: "TODO" | "IN_PROGRESS" | "DONE";
  label: string;
  dot: string;
}> = [
  { key: "TODO", label: "To Do", dot: "bg-[#A1A1AA]" },
  { key: "IN_PROGRESS", label: "In Progress", dot: "bg-[#0052FF]" },
  { key: "DONE", label: "Selesai", dot: "bg-[#059669]" },
];

export function MilestonesClient() {
  const [milestones, setMilestones] = useState<MilestoneItem[]>([]);
  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);

  const [teamId, setTeamId] = useState("");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [mRes, tRes] = await Promise.all([
        fetch("/api/milestones", { cache: "no-store" }),
        fetch("/api/teams", { cache: "no-store" }),
      ]);
      if (mRes.ok) {
        const d = (await mRes.json()) as { milestones: MilestoneItem[] };
        setMilestones(d.milestones ?? []);
      }
      if (tRes.ok) {
        const d = (await tRes.json()) as { teams: TeamOption[] };
        const list = d.teams ?? [];
        setTeams(list);
        if (list[0] && !teamId) setTeamId(list[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [teamId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateStatus = async (id: string, status: "TODO" | "IN_PROGRESS" | "DONE") => {
    setMilestones((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
    try {
      const res = await fetch(`/api/milestones/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        toast.error("Gagal memperbarui status.");
        await loadData();
      } else {
        toast.success(`Milestone dipindahkan ke ${status}.`);
      }
    } catch {
      toast.error("Gagal menghubungi server.");
      await loadData();
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedTeam = teams.find((t) => t.id === teamId);
    if (!selectedTeam) {
      toast.error("Pilih tim terlebih dahulu.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/milestones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId: selectedTeam.id,
          competitionName: selectedTeam.competitionName,
          title,
          dueDate: new Date(`${dueDate}T16:59:00.000Z`).toISOString(),
        }),
      });
      if (!res.ok) {
        toast.error("Gagal menambah milestone.");
        return;
      }
      toast.success("Milestone ditambahkan.");
      setTitle("");
      setDueDate("");
      setShowAdd(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const doneCount = milestones.filter((m) => m.status === "DONE").length;
  const pct = milestones.length > 0 ? Math.round((doneCount / milestones.length) * 100) : 0;

  return (
    <div className="flex min-h-screen flex-col bg-white">
      {/* Compact Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-6 py-3">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <h1 className="text-[15px] font-semibold tracking-[-0.015em] text-[#09090B]">
              Milestone Lomba
            </h1>
            <p className="text-xs text-[#71717A] tabular-nums">
              {doneCount} dari {milestones.length} selesai ({pct}%) · Pengingat H-24 jam aktif
            </p>
          </div>
          <div className="hidden h-1.5 w-32 overflow-hidden rounded-full bg-[#ECEEF2] sm:block">
            <div className="h-full bg-[#059669] transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <Button
          size="sm"
          onClick={() => setShowAdd(!showAdd)}
          className="h-8 gap-1.5 rounded-full bg-[#0071E3] px-3.5 text-xs font-medium text-white hover:bg-[#0077ED]"
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah milestone
        </Button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="grid gap-3 border-b border-[#E5E7EB] bg-[#FAFAFB] px-6 py-4 sm:grid-cols-4"
        >
          <div className="space-y-1">
            <Label className="text-[11px]">Tim</Label>
            <select
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
              className="flex h-8.5 w-full rounded-md border border-[#D4D4D8] bg-white px-2.5 text-xs"
              required
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-[11px]">Judul</Label>
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Finalisasi Video Demo 1-Take"
              className="h-8.5 bg-white text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Tenggat</Label>
            <div className="flex gap-2">
              <Input
                required
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-8.5 bg-white text-xs"
              />
              <Button
                type="submit"
                size="sm"
                disabled={saving}
                className="h-8.5 rounded-full bg-[#0071E3] px-3.5 text-xs text-white hover:bg-[#0077ED]"
              >
                Simpan
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* Full-Bleed 3-Column Linear-style Board */}
      {loading ? (
        <p className="p-6 text-xs text-[#71717A]">Memuat papan milestone...</p>
      ) : (
        <div className="grid flex-1 divide-y divide-[#E5E7EB] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {COLUMNS.map((col) => {
            const items = milestones.filter((m) => m.status === col.key);
            return (
              <div key={col.key} className="flex flex-col bg-[#FAFAFB]">
                <div className="flex items-center justify-between border-b border-[#ECEEF2] bg-white px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                    <h2 className="text-xs font-semibold text-[#09090B]">{col.label}</h2>
                  </div>
                  <span className="text-xs text-[#71717A] tabular-nums">{items.length}</span>
                </div>

                <div className="space-y-2.5 p-4">
                  {items.length === 0 ? (
                    <p className="py-10 text-center text-xs text-[#A1A1AA]">Kosong</p>
                  ) : (
                    items.map((m) => {
                      const daysLeft = Math.ceil(
                        (new Date(m.dueDate).getTime() - Date.now()) / 86_400_000,
                      );
                      return (
                        <div
                          key={m.id}
                          className="rounded-lg border border-[#E5E7EB] bg-white p-3.5 transition hover:border-[#D4D4D8]"
                        >
                          <p className="text-[13px] font-medium leading-snug text-[#09090B]">
                            {m.title}
                          </p>
                          <p className="mt-1 text-[11px] text-[#71717A]">
                            {m.team.name} · {m.competitionName}
                          </p>
                          {m.description && (
                            <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
                              {m.description}
                            </p>
                          )}
                          <div className="mt-3 flex items-center justify-between text-[11px] text-[#71717A] tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {new Date(m.dueDate).toLocaleDateString("id-ID", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            </span>
                            {m.status !== "DONE" && (
                              <span
                                className={
                                  daysLeft <= 3 ? "font-medium text-[#DC2626]" : "text-[#71717A]"
                                }
                              >
                                {daysLeft < 0 ? `Lewat ${Math.abs(daysLeft)}h` : `H-${daysLeft}`}
                              </span>
                            )}
                          </div>
                          <div className="mt-3 grid grid-cols-3 gap-1 border-t border-[#F1F2F5] pt-2.5">
                            {(["TODO", "IN_PROGRESS", "DONE"] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                disabled={m.status === st}
                                onClick={() => updateStatus(m.id, st)}
                                className={`rounded py-1 text-[11px] font-medium transition ${
                                  m.status === st
                                    ? "bg-[#09090B] text-white"
                                    : "text-[#71717A] hover:bg-[#F4F5F7] hover:text-[#09090B]"
                                }`}
                              >
                                {st === "TODO" ? "To Do" : st === "IN_PROGRESS" ? "Proses" : "Done"}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
