# 1. CoMatch — Agentic 3H Team Matchmaking & Mentorship Platform

> *Started for College & Competition, built to scale for Company.*

**CoMatch** adalah platform web kolaborasi tim kompetisi **3H (Hacker, Hipster, Hustler)**, bimbingan mentor terintegrasi **Jitsi Meet**, dan pelacak *milestone* lomba eksternal berbasis **Agentic AI** dengan mekanisme **Human-in-the-Loop (HITL) Approval Gate**.

Dibangun untuk **Tech League 2026 — Cabang Software Development (GDG on Campus IPB University)** dengan tema *"Agentic Era: Human-AI Collaboration in the Digital Economy"*.

---

## 2. Key Features

- **Agentic Command Center (SnifoxAI Tool Calling + Task Decomposition):** Pengguna cukup menulis instruksi tingkat tinggi (misalnya membentuk tim 3H untuk lomba Fintech, mencari mentor bisnis, dan menyusun jadwal milestone). Agen AI memecah instruksi menjadi sub-tugas dan mengeksekusi *tool* nyata terhadap PostgreSQL (`validate_portfolio`, `search_3h_candidates`, `propose_team_formation`, `find_available_mentors`, `propose_mentorship_session`, `propose_competition_milestones`).
- **Visible Live Agentic Execution Trace UI:** Menampilkan rencana agen (*Task Decomposition*), panggilan *tool* beserta argumen dan hasil kueri PostgreSQL secara *real-time* melalui Server-Sent Events (SSE).
- **Human-in-the-Loop (HITL) Approval Gate:** Agen **dilarang** mengeksekusi aksi permanen secara sepihak. Seluruh draf (penguncian tim 3H, pengajuan jadwal mentoring, dan penyimpanan milestone) berhenti di status `AWAITING_APPROVAL` hingga manusia menekan **Approve** atau **Reject**.
- **Onboarding 3H & Validasi Portofolio AI:** Mahasiswa memilih peran **Hacker**, **Hipster**, atau **Hustler**, menautkan GitHub/Figma/Behance/Proposal, lalu mengekstrak *skill vector* tervalidasi via `validate_portfolio`.
- **Hybrid Smart Matchmaking:** Menggabungkan *Content-Based Filtering* (kecocokan domain & *skill vector*) dan *Rule-Based Balancing* (komposisi 3H seimbang).
- **Portal Mentor, Auto-Jitsi Meet & Kalender `.ics`:** Saat Mentor menekan **Approve**, sistem otomatis membuat ruang video unik `https://meet.jit.si/CoMatch-{sessionId}-{shortToken}`, menyediakan unduhan kalender `.ics`, mengirim email via Resend, serta menjadwalkan 3 pengingat idempotent (**H-24 jam**, **H-1 jam**, **H-10 menit**) lewat **Vercel Cron Jobs**.
- **External Competition Milestone Tracker:** Papan progres `TODO` / `IN_PROGRESS` / `DONE` untuk perlombaan eksternal lengkap dengan pengingat H-24 jam.
- **Frictionless 1-Click Demo Login & 100% Data Sintetis:** Dewan juri dapat langsung menguji peran Mahasiswa dan Mentor tanpa registrasi; seluruh data seeding 100% fiktif (domain `.example` RFC 2606).

---

## 3. Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Framework Full-Stack** | Next.js 16 (App Router, TypeScript strict) |
| **UI & Styling** | Tailwind CSS v4, shadcn/ui, Lucide Icons, Sonner |
| **Database & ORM** | PostgreSQL (Neon / Supabase) + Prisma ORM v6 |
| **AI Agent Gateway** | SnifoxAI via SDK resmi `openai` (+ Deterministic Agentic Fallback) |
| **Video Conferencing** | Jitsi Meet (`https://meet.jit.si/CoMatch-{sessionId}-{shortToken}`) |
| **Email & Kalender** | Resend + RFC 5545 `.ics` generator |
| **Scheduler & Hosting** | Vercel Cron Jobs (`/api/cron/reminders`) & Vercel |
| **Autentikasi** | HTTP-only JWT Cookie (`jose`) + `bcryptjs` |

---

## 4. System Prerequisites

- **Node.js** `>= 20.x` (disarankan LTS 20/22)
- **npm** `>= 10.x`
- **PostgreSQL** `>= 15` (lokal atau managed serverless seperti Neon / Supabase)
- *(Opsional)* API key **SnifoxAI** dan **Resend** — aplikasi tetap berjalan stabil menggunakan *Deterministic Agentic Fallback* dan simulasi email bila API key belum diisi.

---

## 5. Environment Variables

Salin `.env.example` menjadi `.env` lalu lengkapi nilainya:

```env
# PostgreSQL (Neon / Supabase)
DATABASE_URL="postgresql://USER:PASSWORD@HOST-pooler.REGION.aws.neon.tech/comatch?sslmode=require&pgbouncer=true"
DIRECT_URL="postgresql://USER:PASSWORD@HOST.REGION.aws.neon.tech/comatch?sslmode=require"

# SnifoxAI (OpenAI-compatible Gateway)
SNIFOX_API_KEY=""
SNIFOX_BASE_URL="https://api.snifoxai.com/v1"
SNIFOX_MODEL="gpt-4o-mini"
AGENT_FORCE_FALLBACK="false"

# Session JWT Secret (minimal 16 karakter acak)
AUTH_SECRET="ganti-dengan-random-secret-minimal-32-karakter"

# Email via Resend (opsional)
RESEND_API_KEY=""
EMAIL_FROM="CoMatch <onboarding@resend.dev>"

# Vercel Cron Secret
CRON_SECRET="ganti-dengan-cron-secret"

# Public URL
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

---

## 6. Getting Started

```bash
# 1. Clone repositori & pasang dependensi
git clone <URL_REPO_COMATCH>
cd comatch
npm install

# 2. Siapkan environment variables
cp .env.example .env
# Edit .env sesuai DATABASE_URL PostgreSQL Anda

# 3. Jalankan migrasi database & seed data sintetis (100% fiktif)
npx prisma migrate deploy
npm run db:seed

# 4. Jalankan server pengembangan
npm run dev
```

Buka `http://localhost:3000` di browser.

Untuk *production build*:

```bash
npm run build
npm start
```

---

## 7. Usage Example

Alur *end-to-end* yang dapat langsung diuji dalam < 3 menit:

1. Di halaman utama (`/`), klik **"Login sebagai Akun Demo (Mahasiswa)"**.
2. Di **Agentic Command Center** (`/dashboard`), gunakan contoh instruksi:
   > *"Bentuk tim 3H untuk lomba Fintech Nasional deadline 20 Februari 2027, carikan mentor bisnis, dan susun jadwal milestone."*
3. Klik **Jalankan Agentic Workflow** dan amati panel **Live Agentic Execution Trace** menampilkan *Task Decomposition* serta panggilan tool `search_3h_candidates`, `propose_team_formation`, `find_available_mentors`, `propose_mentorship_session`, dan `propose_competition_milestones`.
4. Agen berhenti pada status **`AWAITING_APPROVAL`**. Tinjau 3 kartu usulan di **HITL Approval Gate**, lalu tekan **Approve & Eksekusi Permanen**.
5. Klik tombol **"Switch ke Mentor"** di pojok kanan atas navbar untuk masuk ke **Portal Mentor** (`/mentor`), lalu tekan **Approve & Buat Jitsi Meet** pada permintaan sesi yang baru masuk.
6. Ruang video unik `https://meet.jit.si/CoMatch-...`, tombol unduh kalender `.ics`, dan 3 pengingat otomatis langsung aktif. Cek pula progres lomba di halaman **Milestone** (`/milestones`).

---

## 8. Demo Credentials

Seluruh akun demo menggunakan **100% data sintetis** dan dapat diakses melalui tombol **Demo Login 1-Klik** di halaman utama, atau dengan login manual berikut:

| Peran | Email | Password |
| :--- | :--- | :--- |
| **Mahasiswa (Hustler)** | `demo.mahasiswa@comatch.example` | `CoMatchDemo2026!` |
| **Mentor (Bisnis & Fintech)** | `demo.mentor@comatch.example` | `CoMatchDemo2026!` |

---

## 9. License & Acknowledgments

- **Lisensi:** MIT License.
- **Penghargaan:** Dikembangkan untuk **Tech League 2026 — GDG on Campus IPB University**. Seluruh nama mahasiswa, universitas, mentor, dan tautan portofolio di `prisma/seed.ts` adalah 100% data sintetis untuk mematuhi regulasi privasi data lomba.
