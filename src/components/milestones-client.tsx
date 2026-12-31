"use client";

import { useCallback, useEffect, useState } from "react";
import { Calendar, CheckCircle2, Circle, Clock, Flag, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";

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
  color: string;
}> = [
  { key: "TODO", label: "To Do", color: "border-slate-200 bg-slate-50/70" },
  { key: "IN_PROGRESS", label: "In Progress", color: "border-indigo-200 bg-indigo-50/40" },
  { key: "DONE", label: "Selesai", color: "border-emerald-200 bg-emerald-50/40" },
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
    loadData();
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
        toast.success(`Status milestone diubah ke ${status}.`);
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
      toast.success("Milestone berhasil ditambahkan!");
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
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
            External Competition Milestone Tracker
          </Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Papan Progres Milestone Lomba
          </h1>
          <p className="text-sm text-slate-600">
            Seluruh tahapan lomba yang disetujui melalui HITL Approval Gate otomatis masuk ke papan
            ini dan terhubung dengan pengingat H-24 jam.
          </p>
        </div>
        <Button size="sm" onClick={() => setShowAdd(!showAdd)} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Tambah Milestone
        </Button>
      </div>

      {/* Overall progress */}
      <Card>
        <CardContent className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm">
            <Flag className="h-4 w-4 text-emerald-600" />
            <span className="font-semibold text-slate-900">
              Progres Keseluruhan: {doneCount}/{milestones.length} selesai ({pct}%)
            </span>
          </div>
          <Progress value={pct} className="h-2.5 sm:w-64" />
        </CardContent>
      </Card>

      {showAdd && (
        <Card className="border-indigo-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Tambah Milestone Manual</CardTitle>
            <CardDescription className="text-xs">
              Atau gunakan Agentic Command Center untuk menyusun rangkaian milestone otomatis.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <Label className="text-xs">Tim</Label>
                <select
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs"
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
                <Label className="text-xs">Judul Milestone</Label>
                <Input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Finalisasi Video Demo 1-Take"
                  className="text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tenggat Waktu</Label>
                <div className="flex gap-2">
                  <Input
                    required
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="text-xs"
                  />
                  <Button type="submit" size="sm" disabled={saving}>
                    Simpan
                  </Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* 3-Column Board */}
      {loading ? (
        <p className="text-sm text-slate-500">Memuat papan milestone...</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {COLUMNS.map((col) => {
            const items = milestones.filter((m) => m.status === col.key);
            return (
              <div key={col.key} className={`rounded-xl border p-3.5 ${col.color}`}>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">{col.label}</h3>
                  <Badge variant="secondary">{items.length}</Badge>
                </div>
                <div className="space-y-2.5">
                  {items.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-400">Kosong</p>
                  ) : (
                    items.map((m) => {
                      const daysLeft = Math.ceil(
                        (new Date(m.dueDate).getTime() - Date.now()) / 86_400_000,
                      );
                      return (
                        <div
                          key={m.id}
                          className="rounded-lg border border-slate-200 bg-white p-3 shadow-2xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900">{m.title}</p>
                            {m.status === "DONE" ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                            ) : m.status === "IN_PROGRESS" ? (
                              <Clock className="h-4 w-4 shrink-0 text-indigo-600" />
                            ) : (
                              <Circle className="h-4 w-4 shrink-0 text-slate-300" />
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] font-medium text-indigo-700">
                            {m.team.name} · {m.competitionName}
                          </p>
                          {m.description && (
                            <p className="mt-1 text-[11px] text-slate-600">{m.description}</p>
                          )}
                          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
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
                                  daysLeft <= 3 ? "font-semibold text-rose-600" : "text-slate-500"
                                }
                              >
                                {daysLeft < 0 ? `Terlambat ${Math.abs(daysLeft)}h` : `H-${daysLeft}`}
                              </span>
                            )}
                          </div>
                          <div className="mt-2.5 flex gap-1 border-t border-slate-100 pt-2">
                            {(["TODO", "IN_PROGRESS", "DONE"] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                disabled={m.status === st}
                                onClick={() => updateStatus(m.id, st)}
                                className={`flex-1 rounded px-1.5 py-1 text-[10px] font-medium transition ${
                                  m.status === st
                                    ? "bg-slate-900 text-white"
                                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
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
