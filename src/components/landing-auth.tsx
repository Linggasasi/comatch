"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  Video,
  CheckCircle2,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function LandingAuth() {
  const router = useRouter();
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
          ? "Masuk sebagai Akun Demo Mahasiswa (Hustler)"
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
      toast.success("Login berhasil!");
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
      toast.success("Akun berhasil dibuat!");
      router.push(data.redirectTo ?? "/onboarding");
      router.refresh();
    } catch {
      toast.error("Terjadi kesalahan saat registrasi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-slate-900">CoMatch</span>
            <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
              Tech League 2026
            </span>
          </div>
        </div>
        <Badge variant="outline" className="hidden bg-white text-slate-600 sm:inline-flex">
          100% Data Sintetis · Human-in-the-Loop AI
        </Badge>
      </header>

      <main className="mx-auto grid max-w-7xl gap-10 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-14">
        {/* Left Hero */}
        <div className="space-y-6 lg:col-span-7">
          <Badge className="bg-indigo-600 text-white hover:bg-indigo-600">
            Agentic Era: Human-AI Collaboration in the Digital Economy
          </Badge>
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Bentuk Tim 3H, Jadwalkan Mentor, &amp; Kelola Lomba dengan{" "}
            <span className="text-indigo-600">Agentic AI</span>
          </h1>
          <p className="max-w-2xl text-base text-slate-600 sm:text-lg">
            <strong>Started for College &amp; Competition, built to scale for Company.</strong>{" "}
            CoMatch mengatasi <em>talent mismatch</em> lintas disiplin (Hacker, Hipster, Hustler)
            lewat validasi portofolio AI, Tool Calling ke PostgreSQL, dan{" "}
            <strong>Human-in-the-Loop Approval Gate</strong> sebelum setiap aksi permanen.
          </p>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <Bot className="mb-2 h-5 w-5 text-indigo-600" />
              <h3 className="text-sm font-semibold text-slate-900">Tool Calling &amp; Live Trace</h3>
              <p className="mt-1 text-xs text-slate-600">
                Agen memecah instruksi &amp; mengeksekusi kueri DB secara transparan di layar.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <ShieldCheck className="mb-2 h-5 w-5 text-emerald-600" />
              <h3 className="text-sm font-semibold text-slate-900">HITL Approval Gate</h3>
              <p className="mt-1 text-xs text-slate-600">
                Agen wajib berhenti menunggu konfirmasi Approve/Reject dari manusia.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <Video className="mb-2 h-5 w-5 text-violet-600" />
              <h3 className="text-sm font-semibold text-slate-900">Auto-Jitsi &amp; Milestone</h3>
              <p className="mt-1 text-xs text-slate-600">
                Room Jitsi Meet unik, kalender <code>.ics</code>, dan pengingat H-24j/H-1j/H-10m.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> 15 Talenta 3H Sintetis
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> 6 Mentor Industri &amp; Dosen
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Tanpa Registrasi untuk Juri
            </span>
          </div>
        </div>

        {/* Right Auth & Demo Card */}
        <div className="lg:col-span-5">
          <Card className="border-slate-200 shadow-lg">
            <CardHeader className="pb-4">
              <CardTitle className="text-xl">Akses Cepat Dewan Juri &amp; Pengguna</CardTitle>
              <CardDescription>
                Gunakan Demo Login 1-Klik dengan data sintetis siap pakai untuk menguji seluruh alur
                end-to-end.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-800">
                  Demo Login 1-Klik (Rekomendasi Smoke Test)
                </p>
                <Button
                  size="lg"
                  className="w-full justify-between bg-indigo-600 hover:bg-indigo-700"
                  onClick={() => handleDemoLogin("STUDENT")}
                  disabled={loadingDemo !== null}
                >
                  <span className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    {loadingDemo === "STUDENT"
                      ? "Memasuki akun demo..."
                      : "Login sebagai Akun Demo (Mahasiswa)"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full justify-between border-indigo-300 bg-white text-indigo-900 hover:bg-indigo-50"
                  onClick={() => handleDemoLogin("MENTOR")}
                  disabled={loadingDemo !== null}
                >
                  <span className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4" />
                    {loadingDemo === "MENTOR"
                      ? "Memasuki akun demo..."
                      : "Login sebagai Akun Demo (Mentor)"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>

              <Tabs defaultValue="login" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="login">Login Email</TabsTrigger>
                  <TabsTrigger value="register">Daftar Baru</TabsTrigger>
                </TabsList>

                <TabsContent value="login" className="mt-4">
                  <form onSubmit={handleLogin} className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="login-email">Email</Label>
                      <Input
                        id="login-email"
                        type="email"
                        required
                        placeholder="demo.mahasiswa@comatch.example"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="login-password">Password</Label>
                      <Input
                        id="login-password"
                        type="password"
                        required
                        placeholder="••••••••"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                      />
                    </div>
                    <Button type="submit" className="w-full" disabled={submitting}>
                      {submitting ? "Memproses..." : "Masuk"}
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="register" className="mt-4">
                  <form onSubmit={handleRegister} className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-name">Nama Lengkap</Label>
                      <Input
                        id="reg-name"
                        required
                        placeholder="Contoh: Bima Pratama"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-email">Email</Label>
                      <Input
                        id="reg-email"
                        type="email"
                        required
                        placeholder="bima@kampus.example"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-password">Password</Label>
                        <Input
                          id="reg-password"
                          type="password"
                          required
                          minLength={6}
                          placeholder="Min. 6 karakter"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-role">Peran</Label>
                        <select
                          id="reg-role"
                          value={regRole}
                          onChange={(e) => setRegRole(e.target.value as "STUDENT" | "MENTOR")}
                          className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                        >
                          <option value="STUDENT">Mahasiswa (3H)</option>
                          <option value="MENTOR">Mentor</option>
                        </select>
                      </div>
                    </div>
                    <Button type="submit" className="w-full" disabled={submitting}>
                      {submitting ? "Mendaftar..." : "Buat Akun"}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
