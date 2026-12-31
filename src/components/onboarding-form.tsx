"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Code2,
  ExternalLink,
  Loader2,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import type { PortfolioLinkItem, ValidatedSkillsPayload } from "@/lib/ai/types";

interface InitialProfileData {
  fullName: string;
  major: string;
  university: string;
  role3h: "HACKER" | "HIPSTER" | "HUSTLER";
  headline: string;
  bio: string;
  cvUrl: string;
  linkedinUrl: string;
  interests: string[];
  portfolioLinks: PortfolioLinkItem[];
  validationStatus: string;
  skillScore: number;
  validatedSkills: ValidatedSkillsPayload | null;
}

const ROLE_CARDS = [
  {
    id: "HACKER" as const,
    title: "Hacker",
    subtitle: "Teknis / Software & AI Engineer",
    desc: "Repositori GitHub/GitLab, arsitektur web/mobile, ML, atau IoT.",
    icon: Code2,
  },
  {
    id: "HIPSTER" as const,
    title: "Hipster",
    subtitle: "Desainer / UI-UX & Kreatif",
    desc: "Prototipe Figma, studi kasus UX, Behance/Dribbble, design system.",
    icon: Palette,
  },
  {
    id: "HUSTLER" as const,
    title: "Hustler",
    subtitle: "Bisnis / Strategi & Pitching",
    desc: "Proposal bisnis, pitch deck, riset pasar, dan proyeksi keuangan.",
    icon: TrendingUp,
  },
];

const INTEREST_OPTIONS = [
  "fintech",
  "agritech",
  "healthtech",
  "edtech",
  "ai",
  "saas",
  "social-impact",
  "business-plan",
];

export function OnboardingForm({ initial }: { initial: InitialProfileData }) {
  const [fullName, setFullName] = useState(initial.fullName);
  const [major, setMajor] = useState(initial.major);
  const [university, setUniversity] = useState(initial.university);
  const [role3h, setRole3h] = useState<"HACKER" | "HIPSTER" | "HUSTLER">(initial.role3h);
  const [headline, setHeadline] = useState(initial.headline);
  const [bio, setBio] = useState(initial.bio);
  const [cvUrl, setCvUrl] = useState(initial.cvUrl);
  const [linkedinUrl, setLinkedinUrl] = useState(initial.linkedinUrl);
  const [interests, setInterests] = useState<string[]>(initial.interests);
  const [links, setLinks] = useState<PortfolioLinkItem[]>(
    initial.portfolioLinks.length > 0
      ? initial.portfolioLinks
      : [{ type: "github", url: "", label: "" }],
  );

  const [validationStatus, setValidationStatus] = useState(initial.validationStatus);
  const [skillScore, setSkillScore] = useState(initial.skillScore);
  const [validatedSkills, setValidatedSkills] = useState<ValidatedSkillsPayload | null>(
    initial.validatedSkills,
  );

  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);

  const toggleInterest = (tag: string) => {
    setInterests((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const addLink = () => {
    const defaultType =
      role3h === "HACKER" ? "github" : role3h === "HIPSTER" ? "figma" : "proposal";
    setLinks((prev) => [...prev, { type: defaultType, url: "", label: "" }]);
  };

  const updateLink = (idx: number, field: keyof PortfolioLinkItem, value: string) => {
    setLinks((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)),
    );
  };

  const removeLink = (idx: number) => {
    setLinks((prev) => prev.filter((_, i) => i !== idx));
  };

  const cleanLinks = () =>
    links.filter((l) => l.url.trim().startsWith("http") && l.label.trim().length > 0);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          major,
          university,
          role3h,
          headline,
          bio,
          cvUrl,
          linkedinUrl,
          interests,
          portfolioLinks: cleanLinks(),
          isAvailable: true,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Gagal menyimpan profil.");
        return;
      }
      toast.success("Profil 3H berhasil disimpan!");
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setSaving(false);
    }
  };

  const handleValidateAI = async () => {
    const valid = cleanLinks();
    if (valid.length === 0) {
      toast.error("Tambahkan minimal 1 tautan portofolio (URL http/https + label) terlebih dahulu.");
      return;
    }
    setValidating(true);
    try {
      const res = await fetch("/api/profile/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role3h, portfolioLinks: valid }),
      });
      const data = (await res.json()) as {
        error?: string;
        skillScore?: number;
        validationStatus?: string;
        validatedSkills?: ValidatedSkillsPayload;
      };
      if (!res.ok) {
        toast.error(data.error ?? "Validasi portofolio gagal.");
        return;
      }
      if (typeof data.skillScore === "number") setSkillScore(data.skillScore);
      if (data.validationStatus) setValidationStatus(data.validationStatus);
      if (data.validatedSkills) setValidatedSkills(data.validatedSkills);
      toast.success("Agen AI selesai mengekstrak Skill Vector dari portofolio Anda!");
    } catch {
      toast.error("Gagal menghubungi agen validasi.");
    } finally {
      setValidating(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div>
        <Badge className="bg-indigo-600 text-white hover:bg-indigo-600">
          Framework Peran 3H + Validasi AI
        </Badge>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Onboarding Profil &amp; Portofolio 3H
        </h1>
        <p className="text-sm text-slate-600">
          Lengkapi identitas peran Anda (Hacker, Hipster, atau Hustler) lalu jalankan tool{" "}
          <code>validate_portfolio</code> agar Agen AI mengekstrak <em>skill vector</em> untuk
          Smart Matchmaking.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form Profil (Left) */}
        <form onSubmit={handleSave} className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">1. Pilih Peran Utama 3H</CardTitle>
              <CardDescription className="text-xs">
                Digunakan oleh Hybrid Smart Matchmaking untuk menyeimbangkan komposisi tim.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
              {ROLE_CARDS.map((card) => {
                const Icon = card.icon;
                const selected = role3h === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setRole3h(card.id)}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      selected
                        ? "border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 ${selected ? "text-indigo-600" : "text-slate-500"}`}
                    />
                    <p className="mt-2 text-sm font-bold text-slate-900">{card.title}</p>
                    <p className="text-[11px] font-medium text-indigo-700">{card.subtitle}</p>
                    <p className="mt-1 text-[11px] text-slate-600">{card.desc}</p>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">2. Identitas &amp; Minat Kompetisi</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Nama Lengkap</Label>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Jurusan</Label>
                  <Input
                    value={major}
                    onChange={(e) => setMajor(e.target.value)}
                    placeholder="Contoh: Ilmu Komputer"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Universitas / Kampus</Label>
                  <Input
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    placeholder="Contoh: Universitas Cakrawala Nusantara"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Headline Singkat</Label>
                  <Input
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Contoh: Full-stack Next.js & AI Engineer"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Bio Ringkas</Label>
                <Textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Ceritakan pengalaman lomba atau proyek terbaik Anda..."
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Tautan CV (opsional)</Label>
                  <Input
                    type="url"
                    value={cvUrl}
                    onChange={(e) => setCvUrl(e.target.value)}
                    placeholder="https://docs.example/cv.pdf"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Tautan LinkedIn (opsional)</Label>
                  <Input
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/..."
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Minat Domain Lomba</Label>
                <div className="flex flex-wrap gap-1.5">
                  {INTEREST_OPTIONS.map((tag) => {
                    const active = interests.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleInterest(tag)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                          active
                            ? "border-indigo-600 bg-indigo-600 text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        #{tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-base">3. Tautan Portofolio 3H</CardTitle>
                <CardDescription className="text-xs">
                  Tambahkan GitHub, Figma, Behance, Proposal, atau Pitch Deck untuk divalidasi AI.
                </CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addLink} className="gap-1">
                <Plus className="h-3.5 w-3.5" /> Tambah
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {links.map((item, idx) => (
                <div key={idx} className="grid gap-2 rounded-lg border border-slate-200 p-2.5 sm:grid-cols-12">
                  <select
                    value={item.type}
                    onChange={(e) => updateLink(idx, "type", e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-2 text-xs sm:col-span-3"
                  >
                    <option value="github">GitHub</option>
                    <option value="figma">Figma</option>
                    <option value="behance">Behance</option>
                    <option value="dribbble">Dribbble</option>
                    <option value="proposal">Proposal</option>
                    <option value="pitch_deck">Pitch Deck</option>
                    <option value="other">Lainnya</option>
                  </select>
                  <Input
                    placeholder="Label (mis. Proposal Fintech)"
                    value={item.label}
                    onChange={(e) => updateLink(idx, "label", e.target.value)}
                    className="text-xs sm:col-span-4"
                  />
                  <Input
                    placeholder="https://..."
                    value={item.url}
                    onChange={(e) => updateLink(idx, "url", e.target.value)}
                    className="text-xs sm:col-span-4"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeLink(idx)}
                    className="sm:col-span-1"
                  >
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <Button type="submit" variant="outline" disabled={saving}>
                  {saving ? "Menyimpan..." : "Simpan Profil"}
                </Button>
                <Button
                  type="button"
                  onClick={handleValidateAI}
                  disabled={validating}
                  className="gap-1.5 bg-indigo-600 hover:bg-indigo-700"
                >
                  {validating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Memvalidasi dengan Agen AI...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Validasi Portofolio (AI Tool)
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>

        {/* Right: Hasil Skill Vector AI */}
        <div className="space-y-4 lg:col-span-5">
          <Card className="border-indigo-200 bg-white">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  AI Validated Skill Vector
                </CardTitle>
                <Badge
                  className={
                    validationStatus === "VALIDATED"
                      ? "bg-emerald-600 text-white hover:bg-emerald-600"
                      : "bg-slate-200 text-slate-700"
                  }
                >
                  {validationStatus}
                </Badge>
              </div>
              <CardDescription className="text-xs">
                Hasil ekstraksi tool <code>validate_portfolio(userId, role3H, portfolioLinks)</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-xl bg-indigo-50 p-4">
                <div>
                  <p className="text-xs font-medium text-indigo-700">Skor Kesiapan 3H</p>
                  <p className="text-3xl font-extrabold text-indigo-950">{skillScore}/100</p>
                </div>
                <CheckCircle2
                  className={`h-10 w-10 ${
                    validationStatus === "VALIDATED" ? "text-emerald-600" : "text-slate-300"
                  }`}
                />
              </div>

              {validatedSkills && validatedSkills.skills.length > 0 ? (
                <>
                  <p className="text-xs leading-relaxed text-slate-600">{validatedSkills.summary}</p>
                  <div className="space-y-2.5">
                    {validatedSkills.skills.map((sk) => (
                      <div key={sk.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-800">{sk.name}</span>
                          <span className="font-mono font-semibold text-indigo-700">
                            {sk.score}/100
                          </span>
                        </div>
                        <Progress value={sk.score} className="h-2" />
                      </div>
                    ))}
                  </div>

                  {validatedSkills.strengths.length > 0 && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs">
                      <p className="font-semibold text-emerald-900">Keunggulan Utama</p>
                      <p className="mt-0.5 text-emerald-800">
                        {validatedSkills.strengths.join(" · ")}
                      </p>
                    </div>
                  )}

                  <p className="font-mono text-[10px] text-slate-400">
                    Validator: {validatedSkills.validatedBy} ({validatedSkills.model})
                  </p>
                </>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  Belum divalidasi. Klik tombol <strong>Validasi Portofolio (AI Tool)</strong> untuk
                  mengekstrak skill vector Anda.
                </div>
              )}

              {cleanLinks().length > 0 && (
                <div className="space-y-1.5 border-t border-slate-100 pt-3">
                  <p className="text-xs font-semibold text-slate-700">Tautan Tersimpan</p>
                  {cleanLinks().map((l, idx) => (
                    <a
                      key={idx}
                      href={l.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5 text-xs text-indigo-700 hover:bg-indigo-50"
                    >
                      <span>
                        [{l.type}] {l.label}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
