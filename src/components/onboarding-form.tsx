"use client";

import { useState } from "react";
import {
  Check,
  Code2,
  ExternalLink,
  Loader2,
  Palette,
  Plus,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

const ROLE_OPTIONS = [
  {
    id: "HACKER" as const,
    title: "Hacker",
    subtitle: "Software & AI Engineer",
    desc: "GitHub/GitLab, arsitektur sistem, web/mobile, ML.",
    icon: Code2,
  },
  {
    id: "HIPSTER" as const,
    title: "Hipster",
    subtitle: "Product & UI/UX Designer",
    desc: "Figma, riset pengguna, Behance/Dribbble, design system.",
    icon: Palette,
  },
  {
    id: "HUSTLER" as const,
    title: "Hustler",
    subtitle: "Business & Strategy",
    desc: "Proposal bisnis, pitch deck, riset pasar, keuangan.",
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
      toast.success("Profil 3H disimpan.");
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
      toast.success("Skill vector berhasil diekstrak dari portofolio.");
    } catch {
      toast.error("Gagal menghubungi agen validasi.");
    } finally {
      setValidating(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      {/* Compact Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-6 py-3">
        <div>
          <h1 className="text-[15px] font-semibold tracking-[-0.015em] text-[#09090B]">
            Profil 3H &amp; Portofolio
          </h1>
          <p className="text-xs text-[#71717A]">
            Data profil dan hasil validasi skill vector digunakan langsung oleh mesin matchmaking.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleValidateAI}
            disabled={validating}
            className="h-8 gap-1.5 border-[#D4D4D8] text-xs font-medium text-[#09090B]"
          >
            {validating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {validating ? "Memvalidasi..." : "Validasi Portofolio AI"}
          </Button>
        </div>
      </div>

      {/* Split Settings Layout */}
      <div className="grid flex-1 lg:grid-cols-12">
        {/* Left: Clean Settings Form */}
        <form
          onSubmit={handleSave}
          className="divide-y divide-[#ECEEF2] border-b border-[#E5E7EB] lg:col-span-8 lg:border-r lg:border-b-0"
        >
          {/* Role 3H Selector */}
          <div className="space-y-3 p-6">
            <div>
              <h2 className="text-sm font-semibold text-[#09090B]">Peran Utama 3H</h2>
              <p className="text-xs text-[#71717A]">
                Pilih peran yang paling sesuai dengan kontribusi inti Anda dalam tim.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {ROLE_OPTIONS.map((card) => {
                const Icon = card.icon;
                const selected = role3h === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setRole3h(card.id)}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      selected
                        ? "border-[#0071E3] bg-[#F5F9FF] ring-1 ring-[#0071E3]"
                        : "border-[#E5E5EA] bg-white hover:border-[#D2D2D7]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Icon className={`h-4 w-4 ${selected ? "text-[#0071E3]" : "text-[#6E6E73]"}`} />
                      {selected && <Check className="h-4 w-4 text-[#0071E3]" />}
                    </div>
                    <p className="mt-2.5 text-sm font-semibold text-[#09090B]">{card.title}</p>
                    <p className="text-xs text-[#52525B]">{card.subtitle}</p>
                    <p className="mt-1 text-[11px] leading-snug text-[#71717A]">{card.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Identity Fields */}
          <div className="space-y-4 p-6">
            <h2 className="text-sm font-semibold text-[#09090B]">Identitas &amp; Domain Minat</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#3F3F46]">Nama Lengkap</Label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#3F3F46]">Jurusan</Label>
                <Input
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  placeholder="Ilmu Komputer"
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#3F3F46]">Universitas / Kampus</Label>
                <Input
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  placeholder="Universitas Cakrawala Nusantara"
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#3F3F46]">Headline</Label>
                <Input
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Full-stack Next.js & AI Engineer"
                  className="h-9 text-sm"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-[#3F3F46]">Bio Ringkas</Label>
              <Textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Ringkasan pengalaman proyek atau kompetisi..."
                className="text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#3F3F46]">Tautan CV</Label>
                <Input
                  type="url"
                  value={cvUrl}
                  onChange={(e) => setCvUrl(e.target.value)}
                  placeholder="https://docs.example/cv.pdf"
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#3F3F46]">LinkedIn</Label>
                <Input
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/..."
                  className="h-9 text-sm"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-medium text-[#3F3F46]">Domain Kompetisi</Label>
              <div className="flex flex-wrap gap-1.5">
                {INTEREST_OPTIONS.map((tag) => {
                  const active = interests.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleInterest(tag)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? "border-[#09090B] bg-[#09090B] text-white"
                          : "border-[#E5E7EB] bg-white text-[#52525B] hover:border-[#A1A1AA] hover:text-[#09090B]"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Portfolio Links */}
          <div className="space-y-3 p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#09090B]">Tautan Portofolio</h2>
                <p className="text-xs text-[#71717A]">
                  GitHub, Figma, Behance, Proposal, atau Pitch Deck untuk ekstraksi skill.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addLink}
                className="h-8 gap-1 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Tambah tautan
              </Button>
            </div>

            <div className="space-y-2">
              {links.map((item, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-12">
                  <select
                    value={item.type}
                    onChange={(e) => updateLink(idx, "type", e.target.value)}
                    className="h-9 rounded-md border border-[#D4D4D8] bg-white px-2 text-xs sm:col-span-3"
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
                    placeholder="Label karya"
                    value={item.label}
                    onChange={(e) => updateLink(idx, "label", e.target.value)}
                    className="h-9 text-xs sm:col-span-4"
                  />
                  <Input
                    placeholder="https://..."
                    value={item.url}
                    onChange={(e) => updateLink(idx, "url", e.target.value)}
                    className="h-9 text-xs sm:col-span-4"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeLink(idx)}
                    className="h-9 w-9 text-[#A1A1AA] hover:text-[#DC2626] sm:col-span-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3">
              <Button
                type="submit"
                disabled={saving}
                className="h-9 rounded-full bg-[#0071E3] px-5 text-xs font-medium text-white hover:bg-[#0077ED]"
              >
                {saving ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </div>
          </div>
        </form>

        {/* Right Rail: Skill Vector Panel */}
        <aside className="bg-[#FAFAFB] p-6 lg:col-span-4">
          <div className="sticky top-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#09090B]">Skill Vector AI</h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  validationStatus === "VALIDATED"
                    ? "bg-[#ECFDF3] text-[#027A48]"
                    : "bg-[#F4F5F7] text-[#71717A]"
                }`}
              >
                {validationStatus === "VALIDATED" ? "Tervalidasi" : validationStatus}
              </span>
            </div>

            <div className="rounded-lg border border-[#E5E7EB] bg-white p-4">
              <p className="text-xs text-[#71717A]">Skor kesiapan agregat</p>
              <p className="mt-1 text-3xl font-semibold tracking-tight text-[#09090B] tabular-nums">
                {skillScore}
                <span className="text-base font-normal text-[#A1A1AA]"> / 100</span>
              </p>
            </div>

            {validatedSkills && validatedSkills.skills.length > 0 ? (
              <div className="space-y-4">
                <p className="text-xs leading-relaxed text-[#52525B]">{validatedSkills.summary}</p>
                <div className="space-y-3">
                  {validatedSkills.skills.map((sk) => (
                    <div key={sk.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#09090B]">{sk.name}</span>
                        <span className="font-mono text-[11px] text-[#52525B] tabular-nums">
                          {sk.score}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                        <div className="h-full bg-[#09090B]" style={{ width: `${sk.score}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                {validatedSkills.strengths.length > 0 && (
                  <div className="border-t border-[#E5E7EB] pt-3 text-xs">
                    <p className="font-medium text-[#09090B]">Keunggulan utama</p>
                    <p className="mt-0.5 text-[#52525B]">{validatedSkills.strengths.join(" · ")}</p>
                  </div>
                )}

                <p className="font-mono text-[10px] text-[#A1A1AA]">
                  {validatedSkills.validatedBy} ({validatedSkills.model})
                </p>
              </div>
            ) : (
              <p className="text-xs text-[#71717A]">
                Belum divalidasi. Klik <strong>Validasi Portofolio AI</strong> di kanan atas untuk
                mengekstrak skill vector Anda.
              </p>
            )}

            {cleanLinks().length > 0 && (
              <div className="space-y-1.5 border-t border-[#E5E7EB] pt-4">
                <p className="text-xs font-medium text-[#09090B]">Tautan aktif</p>
                {cleanLinks().map((l, idx) => (
                  <a
                    key={idx}
                    href={l.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-md py-1 text-xs text-[#52525B] hover:text-[#0052FF]"
                  >
                    <span className="truncate">{l.label}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
