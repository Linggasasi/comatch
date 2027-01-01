"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronRight,
  Code2,
  Flag,
  Palette,
  ShieldCheck,
  TrendingUp,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LandingAuth() {
  const router = useRouter();
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [loadingDemo, setLoadingDemo] = useState<"STUDENT" | "MENTOR" | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regRole, setRegRole] = useState<"STUDENT" | "MENTOR">("STUDENT");

  const handleDemoLogin = async (role: "STUDENT" | "MENTOR") => {
    setLoadingDemo(role);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = (await res.json()) as { redirectTo?: string; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Gagal login akun demo.");
        return;
      }
      toast.success(
        role === "STUDENT"
          ? "Masuk sebagai Akun Demo Mahasiswa"
          : "Masuk sebagai Akun Demo Mentor",
      );
      router.push(data.redirectTo ?? "/dashboard");
      router.refresh();
    } catch {
      toast.error("Koneksi gagal. Coba lagi.");
    } finally {
      setLoadingDemo(null);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = (await res.json()) as { redirectTo?: string; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Email atau password salah.");
        return;
      }
      toast.success("Berhasil masuk.");
      router.push(data.redirectTo ?? "/dashboard");
      router.refresh();
    } catch {
      toast.error("Terjadi kesalahan saat login.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: regName,
          email: regEmail,
          password: regPassword,
          roleType: regRole,
        }),
      });
      const data = (await res.json()) as { redirectTo?: string; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Registrasi gagal.");
        return;
      }
      toast.success("Akun berhasil dibuat.");
      router.push(data.redirectTo ?? "/onboarding");
      router.refresh();
    } catch {
      toast.error("Terjadi kesalahan saat registrasi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#1D1D1F]">
      {/* Sticky Apple-Style Translucent Navbar */}
      <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-12 max-w-5xl items-center justify-between px-6">
          <a href="#top" className="flex items-center gap-2 text-[#1D1D1F]">
            <BrandMark size={20} />
            <span className="text-[15px] font-semibold tracking-[-0.02em]">CoMatch</span>
          </a>

          <nav className="hidden items-center gap-7 text-xs text-[#6E6E73] md:flex">
            <a href="#peran" className="transition hover:text-[#1D1D1F]">
              Peran 3H
            </a>
            <a href="#cara-kerja" className="transition hover:text-[#1D1D1F]">
              Cara Kerja
            </a>
            <a href="#fitur" className="transition hover:text-[#1D1D1F]">
              Fitur
            </a>
            <a href="#mulai" className="transition hover:text-[#1D1D1F]">
              Masuk
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <a
              href="#mulai"
              className="text-xs font-medium text-[#1D1D1F] transition hover:text-[#0071E3]"
            >
              Masuk
            </a>
            <button
              type="button"
              onClick={() => handleDemoLogin("STUDENT")}
              disabled={loadingDemo !== null}
              className="rounded-full bg-[#0071E3] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#0077ED] disabled:opacity-60"
            >
              {loadingDemo === "STUDENT" ? "Memuat..." : "Coba Demo"}
            </button>
          </div>
        </div>
      </header>

      {/* SECTION 1: Hero Introduction */}
      <section id="top" className="bg-white px-6 pt-20 pb-24 sm:pt-28 sm:pb-28">
        <div className="mx-auto max-w-4xl text-center">
          <p className="text-sm font-medium text-[#6E6E73]">CoMatch · Tech League 2026</p>
          <h1 className="mt-3 text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-[#1D1D1F] sm:text-6xl">
            Bentuk tim 3H yang tepat.
            <br />
            Kendali tetap di tangan Anda.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#6E6E73] sm:text-xl">
            Platform kolaborasi tim kompetisi, penjadwalan mentor Jitsi Meet, dan pelacak milestone
            dengan agen AI yang transparan dan selalu menunggu persetujuan manusia.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => handleDemoLogin("STUDENT")}
              disabled={loadingDemo !== null}
              className="rounded-full bg-[#0071E3] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#0077ED] disabled:opacity-60"
            >
              {loadingDemo === "STUDENT" ? "Membuka demo..." : "Coba Demo Mahasiswa"}
            </button>
            <button
              type="button"
              onClick={() => handleDemoLogin("MENTOR")}
              disabled={loadingDemo !== null}
              className="inline-flex items-center gap-1 rounded-full border border-[#D2D2D7] bg-white px-6 py-3 text-sm font-medium text-[#1D1D1F] transition hover:bg-[#F5F5F7] disabled:opacity-60"
            >
              {loadingDemo === "MENTOR" ? "Membuka portal..." : "Coba Demo Mentor"}
            </button>
            <a
              href="#mulai"
              className="inline-flex items-center gap-0.5 text-sm font-medium text-[#0071E3] hover:underline"
            >
              Masuk dengan email
              <ChevronRight className="h-4 w-4" />
            </a>
          </div>
        </div>

        {/* Calm Light-Mode Product Preview Showcase */}
        <div className="mx-auto mt-16 max-w-5xl rounded-[28px] bg-[#F5F5F7] p-5 sm:p-10">
          <div className="overflow-hidden rounded-2xl border border-black/[0.06] bg-white shadow-[0_20px_50px_-24px_rgba(0,0,0,0.12)]">
            {/* Minimal Window Header */}
            <div className="flex items-center justify-between border-b border-[#F0F0F2] px-5 py-3">
              <div className="flex items-center gap-2">
                <BrandMark size={18} />
                <span className="text-xs font-medium text-[#1D1D1F]">CoMatch Workspace</span>
              </div>
              <span className="text-xs text-[#6E6E73]">Human-in-the-Loop Aktif</span>
            </div>

            {/* Clean Two-Column Product Illustration */}
            <div className="grid divide-y divide-[#F0F0F2] md:grid-cols-12 md:divide-x md:divide-y-0">
              {/* Left: Instruction + Steps */}
              <div className="space-y-5 bg-[#FAFAFC] p-6 md:col-span-5">
                <div>
                  <p className="text-xs font-medium text-[#6E6E73]">Instruksi Pengguna</p>
                  <p className="mt-2 rounded-xl bg-white p-3.5 text-xs leading-relaxed text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                    &ldquo;Bentuk tim 3H untuk lomba Fintech Nasional deadline 20 Februari, carikan
                    mentor bisnis, dan susun jadwal milestone.&rdquo;
                  </p>
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-medium text-[#6E6E73]">Langkah Agen</p>
                  {[
                    "Memvalidasi profil dan portofolio 3H",
                    "Mencari kandidat Hacker & Hipster di database",
                    "Memeriksa slot kosong mentor bisnis",
                    "Berhenti di Approval Gate menunggu Anda",
                  ].map((step, idx) => (
                    <div key={step} className="flex items-center gap-2.5 text-xs text-[#1D1D1F]">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
                          idx < 3
                            ? "bg-[#E8F2FC] text-[#0071E3]"
                            : "bg-[#1D1D1F] text-white"
                        }`}
                      >
                        {idx < 3 ? <Check className="h-3 w-3" /> : "4"}
                      </span>
                      <span>{step}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Calm Approval Preview */}
              <div className="space-y-5 p-6 md:col-span-7">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-[#6E6E73]">Menunggu Persetujuan Anda</p>
                    <h3 className="mt-0.5 text-base font-semibold text-[#1D1D1F]">
                      Usulan Tim Fintech Nusantara
                    </h3>
                  </div>
                  <span className="rounded-full bg-[#F5F5F7] px-3 py-1 text-xs font-medium text-[#1D1D1F]">
                    93% cocok
                  </span>
                </div>

                <div className="divide-y divide-[#F0F0F2] rounded-xl border border-[#F0F0F2]">
                  {[
                    { role: "Hacker", name: "Dimas Prasetyo", note: "Full-Stack & PostgreSQL" },
                    { role: "Hipster", name: "Nadia Kusuma", note: "UI/UX & Figma Prototype" },
                    { role: "Hustler", name: "Raka Aditya", note: "Strategi Bisnis & Pitching" },
                  ].map((m) => (
                    <div
                      key={m.role}
                      className="flex items-center justify-between px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-medium text-[#1D1D1F]">{m.name}</p>
                        <p className="text-[#6E6E73]">{m.note}</p>
                      </div>
                      <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-medium text-[#1D1D1F]">
                        {m.role}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-2.5">
                  <span className="rounded-full border border-[#D2D2D7] px-4 py-1.5 text-xs font-medium text-[#1D1D1F]">
                    Sesuaikan Draf
                  </span>
                  <span className="rounded-full bg-[#0071E3] px-4 py-1.5 text-xs font-medium text-white">
                    Approve &amp; Kunci Tim
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Framework Peran 3H */}
      <section id="peran" className="bg-[#F5F5F7] px-6 py-24">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[#1D1D1F] sm:text-4xl">
              Tiga peran. Satu tim yang seimbang.
            </h2>
            <p className="mt-3 text-base text-[#6E6E73]">
              Started for College &amp; Competition, built to scale for Company. CoMatch mengatasi
              ketidakcocokan talenta lintas disiplin dengan kerangka 3H.
            </p>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {[
              {
                icon: Code2,
                title: "Hacker",
                subtitle: "Teknis & Rekayasa",
                desc: "Membangun aplikasi, API, dan arsitektur produk. Portofolio divalidasi dari repositori GitHub atau GitLab.",
              },
              {
                icon: Palette,
                title: "Hipster",
                subtitle: "Desain & Pengalaman",
                desc: "Merancang alur pengguna, prototipe Figma, dan konsistensi antarmuka agar produk mudah digunakan.",
              },
              {
                icon: TrendingUp,
                title: "Hustler",
                subtitle: "Bisnis & Strategi",
                desc: "Merumuskan model bisnis, validasi pasar, dan presentasi pitching untuk menjawab kebutuhan ekonomi digital.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-3xl bg-white p-8">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F5F5F7] text-[#1D1D1F]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-6 text-xl font-semibold tracking-[-0.015em] text-[#1D1D1F]">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 text-sm font-medium text-[#0071E3]">{item.subtitle}</p>
                  <p className="mt-3 text-sm leading-relaxed text-[#6E6E73]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 3: Cara Kerja (Human-in-the-Loop) */}
      <section id="cara-kerja" className="bg-white px-6 py-24">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[#1D1D1F] sm:text-4xl">
              Agen bekerja cepat. Anda yang memutuskan.
            </h2>
            <p className="mt-3 text-base text-[#6E6E73]">
              Tidak ada tim yang dikunci atau jadwal yang dikirim secara sepihak. Setiap aksi
              permanen melewati gerbang persetujuan manusia.
            </p>
          </div>

          <div className="mt-16 grid gap-10 md:grid-cols-3">
            {[
              {
                num: "1",
                title: "Tulis kebutuhan lomba",
                desc: "Masukkan jenis kompetisi, tenggat waktu, dan kebutuhan mentor dalam bahasa sehari-hari.",
              },
              {
                num: "2",
                title: "Agen mengeksekusi tool nyata",
                desc: "Agen memecah tugas, mencari kandidat 3H dan slot mentor di database, serta menampilkan seluruh prosesnya.",
              },
              {
                num: "3",
                title: "Sesuaikan lalu setujui",
                desc: "Anda dapat mengubah nama tim, mengganti slot waktu, atau mengedit milestone sebelum menekan Approve.",
              },
            ].map((s) => (
              <div key={s.num} className="space-y-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F7] text-sm font-semibold text-[#1D1D1F]">
                  {s.num}
                </span>
                <h3 className="text-lg font-semibold tracking-[-0.015em] text-[#1D1D1F]">
                  {s.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#6E6E73]">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 4: Fitur Utama (Apple Bento) */}
      <section id="fitur" className="bg-[#F5F5F7] px-6 py-24">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[#1D1D1F] sm:text-4xl">
              Semua yang dibutuhkan tim untuk siap berlomba.
            </h2>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-2">
            {[
              {
                icon: ShieldCheck,
                title: "Approval Gate yang bisa diedit",
                desc: "Ubah nama tim, pilih slot mentor alternatif, atau sesuaikan tanggal milestone sebelum keputusan disimpan permanen.",
              },
              {
                icon: Video,
                title: "Jitsi Meet & pengingat otomatis",
                desc: "Begitu mentor menyetujui sesi, ruang video Jitsi Meet unik, unduhan kalender .ics, dan pengingat H-24j, H-1j, serta H-10m langsung aktif.",
              },
              {
                icon: Code2,
                title: "Validasi portofolio terukur",
                desc: "Ekstrak skill vector dari tautan GitHub, Figma, atau proposal untuk rekomendasi tim yang objektif.",
              },
              {
                icon: Flag,
                title: "Pelacak milestone lomba eksternal",
                desc: "Susun tahapan registrasi, proposal, hingga final submission otomatis dalam papan progres sederhana.",
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="rounded-3xl bg-white p-8 sm:p-10">
                  <Icon className="h-6 w-6 text-[#0071E3]" />
                  <h3 className="mt-5 text-xl font-semibold tracking-[-0.015em] text-[#1D1D1F]">
                    {f.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#6E6E73]">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 5: Mulai / Login & Demo */}
      <section id="mulai" className="bg-white px-6 py-24">
        <div className="mx-auto max-w-md">
          <div className="text-center">
            <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[#1D1D1F]">
              Mulai gunakan CoMatch.
            </h2>
            <p className="mt-2.5 text-sm text-[#6E6E73]">
              Langsung uji seluruh alur dengan akun demo sintetis, atau masuk memakai akun email.
            </p>
          </div>

          <div className="mt-8 rounded-3xl bg-[#F5F5F7] p-6 sm:p-8">
            {/* 1-Click Demo */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => handleDemoLogin("STUDENT")}
                disabled={loadingDemo !== null}
                className="flex h-11 w-full items-center justify-center rounded-full bg-[#0071E3] text-sm font-medium text-white transition hover:bg-[#0077ED] disabled:opacity-60"
              >
                {loadingDemo === "STUDENT"
                  ? "Memasuki akun demo..."
                  : "Masuk sebagai Demo Mahasiswa"}
              </button>
              <button
                type="button"
                onClick={() => handleDemoLogin("MENTOR")}
                disabled={loadingDemo !== null}
                className="flex h-11 w-full items-center justify-center rounded-full border border-[#D2D2D7] bg-white text-sm font-medium text-[#1D1D1F] transition hover:bg-[#FAFAFC] disabled:opacity-60"
              >
                {loadingDemo === "MENTOR"
                  ? "Memasuki portal mentor..."
                  : "Masuk sebagai Demo Mentor"}
              </button>
            </div>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-[#E5E5EA]" />
              <span className="text-xs text-[#6E6E73]">atau dengan email</span>
              <div className="h-px flex-1 bg-[#E5E5EA]" />
            </div>

            {/* Clean Segmented Switch */}
            <div className="mb-5 grid grid-cols-2 rounded-full bg-[#E8E8ED] p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setAuthTab("login")}
                className={`rounded-full py-1.5 transition ${
                  authTab === "login"
                    ? "bg-white text-[#1D1D1F] shadow-2xs"
                    : "text-[#6E6E73] hover:text-[#1D1D1F]"
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => setAuthTab("register")}
                className={`rounded-full py-1.5 transition ${
                  authTab === "register"
                    ? "bg-white text-[#1D1D1F] shadow-2xs"
                    : "text-[#6E6E73] hover:text-[#1D1D1F]"
                }`}
              >
                Daftar Baru
              </button>
            </div>

            {authTab === "login" ? (
              <form onSubmit={handleLogin} className="space-y-3.5" autoComplete="off">
                <div className="space-y-1.5">
                  <Label htmlFor="login-email" className="text-xs text-[#6E6E73]">
                    Email
                  </Label>
                  <Input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="off"
                    placeholder="nama@domain.example"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="h-10 rounded-xl border-[#D2D2D7] bg-white text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="login-password" className="text-xs text-[#6E6E73]">
                    Password
                  </Label>
                  <Input
                    id="login-password"
                    type="password"
                    required
                    autoComplete="new-password"
                    placeholder="Masukkan password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="h-10 rounded-xl border-[#D2D2D7] bg-white text-sm"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="mt-1 h-10 w-full rounded-full bg-[#1D1D1F] text-sm font-medium text-white hover:bg-[#323236]"
                >
                  {submitting ? "Memproses..." : "Masuk"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3.5" autoComplete="off">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-name" className="text-xs text-[#6E6E73]">
                    Nama Lengkap
                  </Label>
                  <Input
                    id="reg-name"
                    required
                    placeholder="Bima Pratama"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="h-10 rounded-xl border-[#D2D2D7] bg-white text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-email" className="text-xs text-[#6E6E73]">
                    Email
                  </Label>
                  <Input
                    id="reg-email"
                    type="email"
                    required
                    placeholder="bima@kampus.example"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="h-10 rounded-xl border-[#D2D2D7] bg-white text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-password" className="text-xs text-[#6E6E73]">
                      Password
                    </Label>
                    <Input
                      id="reg-password"
                      type="password"
                      required
                      minLength={6}
                      placeholder="Min. 6 karakter"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="h-10 rounded-xl border-[#D2D2D7] bg-white text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-role" className="text-xs text-[#6E6E73]">
                      Peran
                    </Label>
                    <select
                      id="reg-role"
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value as "STUDENT" | "MENTOR")}
                      className="flex h-10 w-full rounded-xl border border-[#D2D2D7] bg-white px-3 text-sm"
                    >
                      <option value="STUDENT">Mahasiswa</option>
                      <option value="MENTOR">Mentor</option>
                    </select>
                  </div>
                </div>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="mt-1 h-10 w-full rounded-full bg-[#1D1D1F] text-sm font-medium text-white hover:bg-[#323236]"
                >
                  {submitting ? "Mendaftar..." : "Buat Akun"}
                </Button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-black/[0.06] bg-[#F5F5F7] px-6 py-8">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 text-xs text-[#6E6E73]">
          <span>CoMatch · Tech League 2026 — GDG on Campus IPB University</span>
          <span>100% data sintetis untuk demonstrasi</span>
        </div>
      </footer>
    </div>
  );
}
