# Product Requirements Document (PRD) — CoMatch

**Versi:** 1.1 (Tech League 2026 Edition — Vercel-Ready)

**Tanggal:** 31 Desember 2026

**Target Code Freeze:** 6 Januari 2027 (23.59 WIB)

**Kompetisi:** Tech League 2026 — Cabang Software Development (GDG on Campus IPB University)

**Tema:** *"Agentic Era: Human-AI Collaboration in the Digital Economy"*

## 1. Ringkasan Eksekutif & Visi Produk

### 1.1 Latar Belakang Masalah (Konteks Ekonomi Digital)

Di era ekonomi digital, inovasi produk dan startup mahasiswa sering gagal bukan karena kurangnya ide, melainkan karena **talent mismatch**—sulitnya menemukan rekan tim lintas disiplin dengan komposisi peran yang seimbang (*Hacker, Hipster, Hustler*), kurangnya validasi keahlian berbasis portofolio nyata, serta ketiadaan pendampingan terstruktur menuju standar industri.

### 1.2 Solusi: CoMatch

**CoMatch** (*Started for College & Competition, built to scale for Company*) adalah platform web kolaborasi dan inkubasi tim berbasis **Agentic AI**. CoMatch mengotomatisasi validasi portofolio, pencocokan tim berbasis peran 3H, penjadwalan bimbingan mentor terintegrasi **Jitsi Meet**, serta manajemen *milestone* perlombaan eksternal—dengan kendali penuh di tangan manusia melalui mekanisme **Human-in-the-Loop (HITL)**.

### 1.3 Visi Jangka Panjang

* **Fase 1 (Saat Ini — College & Competition):** Inkubasi tim kompetisi mahasiswa lintas kampus dan jurusan.
* **Fase 2 (Pasca-Kompetisi — Company & Corporate):** Ekspansi ke platform *talent matching* dan rekrutmen proyek untuk perusahaan/institusi.

## 2. Target Pengguna (User Personas)

1. **Mahasiswa / Talenta 3H (`STUDENT`):**
   * **Hacker (Teknis/Engineer):** Membawa portofolio GitHub/GitLab, *tech stack*, dan proyek kode.
   * **Hipster (Desainer/Kreatif):** Membawa portofolio Behance/Dribbble dan prototipe Figma.
   * **Hustler (Bisnis/Strategi):** Membawa proposal bisnis, *pitch deck*, dan riset pasar.
   * *Tujuan:* Menemukan rekan tim yang valid, mendapatkan mentor berpengalaman, dan mengelola tenggat lomba tanpa berantakan.

2. **Mentor / Dosen / Praktisi Industri (`MENTOR`):**
   * *Tujuan:* Mengatur jadwal ketersediaan, menyetujui permintaan sesi bimbingan, mengadakan sesi via Jitsi Meet, membagikan materi pelatihan, dan memantau progres tim.

3. **Dewan Juri / Evaluator (`DEMO USER`):**
   * *Tujuan:* Menguji alur *end-to-end* aplikasi (termasuk *Agentic Trace* dan *Approval Gate*) secara cepat tanpa hambatan registrasi melalui tombol **Demo Login**.

## 3. Spesifikasi Teknologi & Strategi Deployment (Vercel-Ready)

Seluruh *tech stack* dipilih secara khusus agar **100% kompatibel dengan arsitektur Serverless Vercel**, cepat dikembangkan dalam *sprint* 6 hari, dan minim konfigurasi infrastruktur (*zero-config deployment*).

| Lapisan | Teknologi | Alasan Pemilihan (Vercel-Friendly) |
| :--- | :--- | :--- |
| **Bahasa Pemrograman** | **TypeScript** | Satu bahasa *full-stack* (frontend & backend) dengan *type-safety* ketat untuk mencegah *runtime crash* saat *live demo*. |
| **Framework Full-Stack** | **Next.js (App Router)** | Dibuat langsung oleh Vercel; frontend (React) dan backend (Route Handlers / Server Actions) menyatu dalam satu repositori tanpa perlu *deploy* server terpisah. |
| **Styling & UI** | **Tailwind CSS + shadcn/ui** | Mempercepat pembuatan antarmuka profesional, responsif, dan konsisten (termasuk komponen *Agentic Trace* & *Approval Card*). |
| **Database** | **PostgreSQL (Neon / Supabase)** | *Serverless PostgreSQL* dengan integrasi langsung di Vercel Marketplace (*connection pooling* bawaan sehingga aman dari batas koneksi *serverless*). |
| **ORM** | **Prisma ORM** | Skema deklaratif, migrasi cepat, dan sangat mudah untuk membuat *seed script* data sintetis. |
| **AI Agent Gateway** | **SnifoxAI** (via SDK `openai`) | Mendukung *OpenAI-compatible Function Calling / Tool Calling* secara stabil dengan skema *pay-as-you-go*. |
| **Video Conferencing** | **Jitsi Meet** | *Zero-backend setup*; cukup *generate* tautan ruangan unik (`https://meet.jit.si/CoMatch-{sessionId}-{shortToken}`) atau *embed* langsung via iframe. |
| **Scheduler & Email** | **Vercel Cron Jobs + Resend** | *Native* di Vercel tanpa perlu server *worker* tambahan; Vercel Cron memicu API pengingat sesi/milestone dan mengirim email via Resend. |
| **Hosting & CI/CD** | **Vercel** | *Auto-deploy* langsung dari repositori GitHub setiap kali ada *push*, HTTPS otomatis, dan *uptime* tinggi hingga akhir masa penjurian. |

## 4. Ruang Lingkup Fitur (Functional Requirements)

### FR-01: Autentikasi & Akses Demo Cepat

* Sistem mendukung registrasi/login berbasis email dan peran (`STUDENT`, `MENTOR`).
* **Wajib Lomba:** Halaman login menyediakan tombol **"Login sebagai Akun Demo (Mahasiswa)"** dan **"Login sebagai Akun Demo (Mentor)"** dengan data sintetis/fiktif siap pakai agar juri dapat langsung melakukan *smoke test*.

### FR-02: Onboarding Profil & Validasi Portofolio 3H

* Mahasiswa melengkapi profil dasar, CV/LinkedIn, dan memilih peran utama (**Hacker**, **Hipster**, atau **Hustler**).
* Mahasiswa mengunggah/menautkan portofolio sesuai peran 3H.
* Agen AI (**SnifoxAI**) mengeksekusi *tool* `validate_portfolio` untuk mengekstrak *skill vector* dan memberikan status validasi pada profil.

### FR-03: Agentic Command Center (Core Tech League Feature)

Pengguna dapat memberikan instruksi tingkat tinggi (contoh: *"Bentuk tim 3H untuk lomba Fintech Nasional deadline 20 Februari, carikan mentor bisnis, dan susun jadwal milestone"*).

* **Task Decomposition:** Agen memecah instruksi menjadi daftar sub-tugas terstruktur.
* **Tool Calling Execution:** Agen memanggil fungsi backend secara terprogram (`search_3h_candidates`, `find_available_mentors`, `propose_mentorship_session`, `propose_competition_milestones`).
* **Visible Agentic Trace UI:** UI wajib menampilkan log eksekusi agen secara transparan (langkah perencanaan, nama *tool* yang dipanggil, ringkasan hasil kueri database, dan status jeda).
* **Human-in-the-Loop (HITL) Approval Gate:** Agen **wajib berhenti** sebelum melakukan mutasi data permanen. Pengguna disajikan kartu ringkasan usulan (kandidat tim, jadwal mentor, atau draf *milestone*) dengan tombol eksplisit **Approve** atau **Reject**.

### FR-04: Hybrid Smart Matchmaking

* Menggabungkan *Content-Based Filtering* (kecocokan *skill vector* hasil kurasi AI) dan *Rule-Based Balancing* (memastikan komposisi peran 3H seimbang).
* Setelah pengguna menekan **Approve** pada *Approval Gate*, sistem mengunci tim di tabel `teams` & `team_members` dan mengirim notifikasi ke anggota.

### FR-05: Direktori Mentor, Penjadwalan & Auto-Jitsi Meet

* Mentor dapat mengisi profil bio, *expertise tags*, dan jadwal ketersediaan (`mentors`).
* Tim (atau melalui usulan Agen AI) mengajukan sesi bimbingan dengan status `PENDING_APPROVAL`.
* **HITL Mentor Approval:** Saat mentor menekan **Approve**, backend secara otomatis:
  1. Mengubah status sesi menjadi `SCHEDULED`.
  2. Membuat URL ruang konferensi video unik: `https://meet.jit.si/CoMatch-{sessionId}-{shortToken}`.
  3. Menjadwalkan pengingat otomatis (H-24 jam, H-1 jam, H-10 menit) yang dieksekusi oleh **Vercel Cron Jobs** dengan *idempotency key*.
  4. Mengirim email notifikasi beserta lampiran kalender `.ics` via **Resend** dan notifikasi dasbor.
  5. Mengaktifkan tombol **"Masuk Sesi"** di UI 10 menit sebelum sesi dimulai.
* **Modul Materi:** Mentor dapat mengunggah tautan/dokumen materi (`session_materials`) pada setiap sesi agar dapat diakses oleh tim.

### FR-06: External Competition Milestone Tracking

* Karena perlombaan diselenggarakan pihak eksternal, tim dapat mencatat informasi lomba dan tenggat akhir.
* Agen AI menyusun draf tahapan *milestone* (Registrasi, Pengumpulan Abstrak, Draf Proposal, Finalisasi Pitch Deck) berstatus `DRAFT`.
* Setelah tim menyetujui melalui *Approval Gate*, *milestone* disimpan ke papan progres (`TODO`, `IN_PROGRESS`, `DONE`) dan terhubung ke sistem pengingat otomatis.

## 5. Alur Pengguna Utama (End-to-End User Flow untuk Demo)

1. **Masuk Aplikasi:** Pengguna klik **"Demo Login (Mahasiswa)"** di halaman utama.
2. **Eksekusi Agen AI:** Di *Agentic Command Center*, pengguna mengetik instruksi pembentukan tim, pencarian mentor, dan penyusunan *milestone* untuk sebuah lomba eksternal.
3. **Observasi Agentic Trace:** Pengguna dan juri melihat secara *real-time* proses *Task Decomposition* dan *Tool Calling* (kueri kandidat 3H ke PostgreSQL, pengecekan slot mentor kosong, dan pembuatan draf *milestone*).
4. **Human-in-the-Loop (Approval Gate):** Agen berhenti pada status `AWAITING_APPROVAL`. Pengguna meninjau rekomendasi kandidat, jadwal mentor, serta *milestone*, lalu menekan tombol **Approve**.
5. **Eksekusi Aksi Permanen:** Sistem menyimpan tim & *milestone*, lalu beralih ke akun **Mentor** (atau simulasi konfirmasi mentor) untuk menyetujui sesi bimbingan sehingga tautan **Jitsi Meet** otomatis terbuat dan tombol **"Masuk Sesi"** muncul.

## 6. Non-Functional Requirements (NFR)

* **Stabilitas & Error Handling:** Seluruh panggilan API **SnifoxAI** dan kueri database wajib memiliki penanganan *error* (*try/catch*) serta *fallback UI* yang ramah agar aplikasi tidak pernah *crash* saat *live demo* 10 menit.
* **Kepatuhan Privasi Data:** 100% data yang ditampilkan pada *live deployment*, repositori, dan video demonstrasi wajib menggunakan **data sintetis/fiktif**.
* **Ketersediaan Layanan (Uptime):** Aplikasi wajib *live* dan dapat diakses publik tanpa kendala otorisasi minimal hingga **19 Januari 2027 pukul 23.59 WIB** (dan disarankan tetap aktif hingga Awarding 30 Januari 2027).
* **Keamanan:** Tidak ada API key yang di-*hardcode*. Seluruh kredensial disimpan di *environment variables* Vercel (`DATABASE_URL`, `SNIFOX_API_KEY`, `SNIFOX_BASE_URL`, `RESEND_API_KEY`).

## 7. Kriteria Penerimaan (Acceptance Criteria — Siap Submission)

* [ ] Seluruh fitur inti (Profil 3H, *Agentic Command Center*, *Tool Calling*, *HITL Approval Gate*, Mentorship + Auto-Jitsi Meet, dan *Milestone Tracker*) berjalan *end-to-end* di URL *live deployment* Vercel.
* [ ] Panel **Agentic Execution Trace** terlihat jelas di antarmuka pengguna.
* [ ] Tidak ada aksi permanen (kunci tim, buat jadwal Jitsi, simpan *milestone*) yang dieksekusi AI tanpa konfirmasi tombol **Approve** dari manusia.
* [ ] Tombol **Demo Login** (Mahasiswa & Mentor) berfungsi dengan data sintetis yang bersih.
* [ ] Repositori publik GitHub/GitLab dilengkapi `README.md` 9 bagian wajib.
* [ ] Video demonstrasi satu *take* (90 detik – 3 menit, min 720p) telah direkam dari versi aplikasi yang sama dengan *live deployment*.

## 8. Metrik Keberhasilan (Success Metrics)

| Kategori | Metrik | Target |
| :--- | :--- | :--- |
| **Teknis & AI** | Keberhasilan *Tool Calling* & *HITL Gate* tanpa *error* | 100% pada skenario *smoke test* & *live demo* |
| **Efisiensi Pengguna** | Waktu pembentukan tim 3H + penjadwalan mentor + draf *milestone* | < 3 menit (dibandingkan proses manual berhari-hari) |
| **Kompetisi** | Kelengkapan 6 *deliverables* Preliminary sebelum *code freeze* | Terunggah sebelum 6 Januari 2027 pukul 23.59 WIB |