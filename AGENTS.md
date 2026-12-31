# AGENT.md — CoMatch Platform (Tech League 2026 Edition)

File ini adalah panduan konteks utama, arsitektur sistem, kontrak *Agentic AI*, dan aturan pengembangan untuk AI Agent di **Antigravity** dalam membangun **CoMatch** untuk **Tech League 2026 — Cabang Software Development (GDG on Campus IPB University)**.

---

## 1. Project Overview & Competition Context

* **Nama Proyek:** **CoMatch** *(sebelumnya SquadMatch)*
* **Filosofi & Narasi Ekonomi Digital:** *Started for College & Competition, built to scale for Company.* CoMatch adalah platform kolaborasi dan inkubasi talenta digital berbasis agen AI yang mengatasi *talent mismatch* lintas disiplin (peran 3H), mempercepat pembentukan tim produk/startup, dan menjembatani kesiapan talenta menuju industri (*College-to-Company*).
* **Tema Lomba:** *"Agentic Era: Human-AI Collaboration in the Digital Economy"*
* **Target Kritis:** **Code Freeze & Submission pada 6 Januari 2027 pukul 23.59 WIB** (tidak ada perubahan kode/arsitektur setelah batas waktu ini).
* **Prioritas Penilaian Juri:**
  1. **Implementasi Agen AI & Kolaborasi Manusia (25% Prelim / 30% Final)** — Wajib *Tool Calling*, *Task Decomposition*, dan *Human-in-the-Loop (HITL)*.
  2. **Fungsionalitas, Stabilitas & Kualitas Teknis (20%)** — *Working software* utuh, stabil saat *smoke test* & *live demo*.
  3. **Identifikasi Masalah & Nilai Solusi Ekonomi Digital (20%)**.

---

## 2. Tech Stack & Infrastructure

* **Frontend:** Next.js (App Router, TypeScript, Tailwind CSS)
* **Backend:** Node.js (TypeScript) / Next.js Route Handlers
* **Database:** PostgreSQL (ORM: Prisma atau Drizzle)
* **AI Gateway:** **SnifoxAI** (OpenAI-compatible API Gateway, gunakan SDK resmi `openai` dengan `baseURL` SnifoxAI dan `SNIFOX_API_KEY`)
* **Video Conferencing:** Jitsi Meet (auto-generated unique room URL: `https://meet.jit.si/CoMatch-{sessionId}-{shortToken}`)
* **Job Scheduler / Queue:** `pg-boss` (berbasis PostgreSQL) atau `node-cron` untuk pengingat otomatis
* **Email & Notifications:** Resend / Nodemailer (dengan lampiran kalender `.ics`) + Notifikasi *real-time* (SSE atau polling ringan yang stabil)
* **Deployment:** Vercel / Railway / Render (URL publik wajib aktif dan stabil minimal hingga **19 Januari 2027**)

---

## 3. Core Agentic Architecture (WAJIB UNTUK PENILAIAN)

Integrasi **SnifoxAI** **DILARANG** hanya berupa *chatbot* tanya-jawab teks. Sistem wajib mengimplementasikan 4 pilar berikut:

1. **Beyond Text Generation & Tool Calling:** Agen AI wajib mengeksekusi fungsi terprogram (kueri database PostgreSQL, validasi portofolio, cek slot mentor, *generate* URL Jitsi Meet, dan menyusun *milestone*).
2. **Reasoning & Task Decomposition:** Ketika pengguna memberi instruksi tingkat tinggi (misal: *"Bentuk tim 3H untuk lomba Fintech Nasional deadline 20 Februari, carikan mentor bisnis, dan buatkan jadwal milestone"*), agen memecahnya menjadi sub-tugas terstruktur.
3. **Visible Agentic Trace UI:** Jangan sembunyikan proses agen di balik *loading spinner* biasa. Tampilkan panel **Agentic Execution Trace** secara *real-time* di UI yang memperlihatkan:
   * Tahap perencanaan (*Planning / Sub-tasks*)
   * Pemanggilan *tool* yang dieksekusi (*Tool Called* + parameter/hasil ringkas)
   * Status berhenti menunggu persetujuan manusia (*Awaiting Human Approval*)
4. **Human-in-the-Loop (HITL) — Approval Gate:** Agen **DILARANG** mengeksekusi aksi permanen/sensitif secara sepihak. Sistem wajib berhenti di *Approval Gate* dan meminta konfirmasi eksplisit dari pengguna/mentor sebelum:
   * Mengunci pembentukan tim & mengirim undangan ke kandidat.
   * Mengonfirmasi jadwal sesi mentoring, membuat *room* Jitsi Meet, dan mengirim email pengingat.
   * Menyimpan rangkaian *timeline milestone* lomba ke database.

### Daftar Tool Calling Kontrak (SnifoxAI Function Calling)
* `validate_portfolio(userId, role3H, portfolioLinks)`: Mengekstrak & memvalidasi *skill vector* dari GitHub/Figma/Proposal.
* `search_3h_candidates(competitionType, requiredRoles, minSkillScore)`: Kueri PostgreSQL untuk mencari kandidat Hacker, Hipster, Hustler yang cocok.
* `find_available_mentors(expertiseTags, preferredDateRange)`: Kueri tabel `mentors` & `mentorship_sessions` untuk mencari slot kosong.
* `propose_mentorship_session(teamId, mentorId, topic, scheduledAt)`: Membuat draf sesi berstatus `AWAITING_APPROVAL` (belum mengunci jadwal/kirim email).
* `propose_competition_milestones(teamId, competitionName, finalDeadline)`: Menyusun draf *timeline* (Registrasi, Abstrak, Proposal, Pitch Deck) berstatus `AWAITING_APPROVAL`.

---

## 4. Core Features & Business Logic

### A. Onboarding & Framework Peran 3H
Setiap mahasiswa melengkapi profil, CV/LinkedIn, dan memilih peran **3H**:
* **Hacker (Teknis/Engineer):** Repositori GitHub/GitLab, *tech stack*, proyek kode.
* **Hipster (Desainer/Kreatif):** Behance/Dribbble, prototipe Figma, aset UI/UX.
* **Hustler (Bisnis/Strategi):** Proposal bisnis, *pitch deck*, riset pasar/validasi ide.

### B. Hybrid Smart Matchmaking
Menggabungkan **Content-Based Filtering** (kecocokan *skill vector* hasil kurasi SnifoxAI) + **Rule-Based Balancing** (komposisi seimbang antar peran 3H) yang dieksekusi oleh Agen AI dan dikonfirmasi lewat *Approval Gate*.

### C. Mentorship, Penjadwalan & Jitsi Meet
* **Direktori Mentor:** Profil dosen/praktisi berisi bio, *expertise tags*, dan jadwal ketersediaan.
* **Auto-Jitsi & Reminder:** Setelah mentor/tim menekan tombol **Approve** pada *Approval Gate*, backend otomatis:
  1. Membuat *room* unik Jitsi Meet (`https://meet.jit.si/CoMatch-{sessionId}-{shortToken}`).
  2. Menjadwalkan pengingat otomatis (dengan *idempotency key*) pada **H-24 jam**, **H-1 jam**, dan **H-10 menit** sebelum sesi.
  3. Mengirim email berisi tautan Jitsi Meet + file `.ics` dan mendorong notifikasi dasbor.
  4. Mengaktifkan tombol **"Masuk Sesi"** di UI 10 menit sebelum mulai.
* **Modul Materi:** Ruang bagi mentor mengunggah materi pelatihan (`session_materials`) dan memantau progres tim.

### D. External Competition Milestone Tracking
Karena perlombaan diadakan di luar kampus (eksternal), tim dapat menginput nama lomba & tanggal tenggat akhir, lalu Agen AI menyusun draf *milestone* (Registrasi, Pengumpulan Karya, Proposal, Pitch Deck) yang setelah disetujui (HITL) otomatis memicu pengingat jadwal.

---

## 5. Database Schema Blueprint (PostgreSQL)

Pastikan skema migrasi mencakup tabel-tabel berikut:

* `users`: `id`, `email`, `password_hash`, `full_name`, `major`, `role_type` (`STUDENT`, `MENTOR`, `ADMIN`), `created_at`
* `student_profiles`: `id`, `user_id`, `role_3h` (`HACKER`, `HIPSTER`, `HUSTLER`), `cv_url`, `linkedin_url`, `portfolio_links` (JSONB), `ai_validated_skills` (JSONB), `validation_status`
* `teams`: `id`, `name`, `competition_name`, `description`, `status`, `created_at`
* `team_members`: `id`, `team_id`, `user_id`, `assigned_role_3h`, `joined_at`
* `mentors`: `id`, `user_id`, `bio`, `expertise_tags` (TEXT[]), `availability_schedule` (JSONB)
* `mentorship_sessions`: `id`, `team_id`, `mentor_id`, `topic`, `scheduled_at`, `jitsi_room_url`, `status` (`PENDING_APPROVAL`, `SCHEDULED`, `COMPLETED`, `CANCELLED`)
* `session_materials`: `id`, `session_id`, `file_url`, `description`, `uploaded_at`
* `competition_milestones`: `id`, `team_id`, `title`, `due_date`, `status` (`DRAFT`, `TODO`, `IN_PROGRESS`, `DONE`)
* `notifications`: `id`, `user_id`, `title`, `message`, `type`, `is_read`, `created_at`
* `agent_runs`: `id`, `user_id`, `prompt`, `plan_steps` (JSONB), `tool_logs` (JSONB), `status` (`RUNNING`, `AWAITING_APPROVAL`, `COMPLETED`, `REJECTED`, `FAILED`), `created_at`
* `agent_approvals`: `id`, `agent_run_id`, `action_type`, `payload` (JSONB), `status` (`PENDING`, `APPROVED`, `REJECTED`), `decided_by`, `decided_at`

---

## 6. Competition Compliance & Coding Standards

1. **Strict TypeScript & Error Handling:** Hindari `any`. Setiap pemanggilan API SnifoxAI dan database wajib memiliki *try/catch*, pesan *error* yang ramah di UI, serta *fallback* agar aplikasi tidak pernah *crash* saat *live demo* 10 menit.
2. **Data Sintetis / Dummy Only (WAJIB):** Seluruh data *seeding* (profil mahasiswa, portofolio, nama mentor, jadwal) wajib menggunakan **data sintetis/fiktif** untuk mematuhi aturan privasi data lomba.
3. **Frictionless Demo Access:** Sediakan tombol **"Login sebagai Akun Demo (Mahasiswa / Mentor)"** di halaman login agar dewan juri dapat langsung melakukan *smoke test* tanpa hambatan otorisasi.
4. **Keamanan:** Jangan pernah *hardcode* API key atau kredensial. Gunakan `.env` (`DATABASE_URL`, `SNIFOX_API_KEY`, `SNIFOX_BASE_URL`, `EMAIL_API_KEY`).
5. **Wajib `README.md` 9 Bagian:** Repositori publik GitHub/GitLab wajib memiliki `README.md` lengkap berisi: (1) Project Header, (2) Key Features, (3) Tech Stack, (4) System Prerequisites, (5) Environment Variables, (6) Getting Started, (7) Usage Example, (8) Demo Credentials, (9) License & Acknowledgments.

---

## 7. Sprint Eksekusi 6 Hari (31 Des 2026 – 6 Jan 2027)

* **Hari 1–2 (31 Des – 1 Jan):** Setup Next.js + PostgreSQL + Seeding Data Sintetis + Auth (Demo Login) + *Core Agentic Loop* (SnifoxAI *Tool Calling* + *Agentic Trace UI* + *HITL Approval Gate*) + Jitsi Meet + Milestone Tracker.
* **Hari 3 (2 Jan):** *Deploy* publik (Vercel + Managed PostgreSQL), *end-to-end smoke test*, *error handling*, dan lengkapi `README.md` 9 bagian.
* **Hari 4 (3 Jan):** Rekam **Video Demonstrasi** (90 detik – 3 menit, min 720p, **wajib 1 take tanpa cut**) menampilkan alur inti, eksekusi *tool calling*, dan *Approval Gate*.
* **Hari 5 (4 Jan):** Finalisasi **Proposal Teknis** (maks. 10 hal isi + 3–6 *screenshot* lampiran), **Poster Karya** (`1080x1350 px` + QR Code tanpa login), dan **Surat Pernyataan Orisinalitas**.
* **Hari 6 (5–6 Jan):** Audit seluruh 6 *deliverables* dan unggah ke `league.gdgocipb.com` jauh sebelum **6 Januari 2027 pukul 23.59 WIB**.

---

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
