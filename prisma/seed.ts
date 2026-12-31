/**
 * CoMatch — Seed Data Sintetis (Tech League 2026)
 *
 * ⚠️ 100% DATA FIKTIF. Seluruh nama, kampus, email (domain `.example` RFC 2606),
 * dan tautan portofolio dibuat untuk keperluan demo dan tidak merujuk ke orang nyata.
 *
 * Jalankan: `npm run db:seed` (idempotent — menghapus & membuat ulang seluruh data).
 */
import {
  PrismaClient,
  Prisma,
  Role3H,
  ValidationStatus,
  type RoleType,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "CoMatchDemo2026!";
const SEED_PASSWORD = "SyntheticUser2026!";

// ───────────────────────── Helpers ─────────────────────────

const DAY = 24 * 60 * 60 * 1000;

/** Tanggal relatif dari sekarang pada jam WIB tertentu (UTC+7). */
function daysFromNow(days: number, hourWIB = 19, minute = 0): Date {
  const d = new Date(Date.now() + days * DAY);
  d.setUTCHours(hourWIB - 7, minute, 0, 0);
  return d;
}

function shortToken(): string {
  return randomBytes(4).toString("hex");
}

function jitsiUrl(sessionId: string): string {
  return `https://meet.jit.si/CoMatch-${sessionId}-${shortToken()}`;
}

type PortfolioLink = { type: string; url: string; label: string };
type Skill = { name: string; score: number };

interface StudentSeed {
  key: string;
  fullName: string;
  email: string;
  major: string;
  university: string;
  role3h: Role3H;
  headline: string;
  bio: string;
  interests: string[];
  skills: Skill[];
  links: PortfolioLink[];
  status?: ValidationStatus;
  isDemo?: boolean;
}

function skillScore(skills: Skill[]): number {
  if (skills.length === 0) return 0;
  return Math.round(skills.reduce((s, k) => s + k.score, 0) / skills.length);
}

function aiSkills(s: StudentSeed): Prisma.InputJsonValue {
  const sorted = [...s.skills].sort((a, b) => b.score - a.score);
  return {
    skills: s.skills,
    summary: `${s.headline}. Skill vector diverifikasi dari ${s.links.length} tautan portofolio.`,
    strengths: sorted.slice(0, 2).map((k) => k.name),
    gaps: sorted.slice(-1).map((k) => k.name),
    validatedBy: "seed-synthetic",
    model: "synthetic",
  };
}

// ───────────────────────── Data Mahasiswa (fiktif) ─────────────────────────

const UNIV = {
  A: "Universitas Cakrawala Nusantara",
  B: "Institut Teknologi Bumi Pertiwi",
  C: "Universitas Lembah Hijau",
  D: "Politeknik Digital Mandiri",
};

const students: StudentSeed[] = [
  // ── Akun DEMO Mahasiswa (Hustler) ──
  {
    key: "demo",
    fullName: "Raka Aditya (Demo)",
    email: "demo.mahasiswa@comatch.example",
    major: "Manajemen Bisnis Digital",
    university: UNIV.A,
    role3h: Role3H.HUSTLER,
    headline: "Business strategist untuk produk fintech & agritech",
    bio: "Mahasiswa tingkat 3 yang gemar riset pasar, menyusun model bisnis, dan pitching. Sedang mencari Hacker & Hipster untuk lomba fintech nasional.",
    interests: ["fintech", "agritech", "business-plan"],
    skills: [
      { name: "Business Model Canvas", score: 86 },
      { name: "Market Research", score: 82 },
      { name: "Pitching", score: 88 },
      { name: "Financial Projection", score: 74 },
    ],
    links: [
      { type: "proposal", url: "https://docs.example/synthetic/raka-proposal-fintech.pdf", label: "Proposal Bisnis Fintech UMKM" },
      { type: "pitch_deck", url: "https://slides.example/synthetic/raka-pitchdeck", label: "Pitch Deck Agritech" },
    ],
    status: ValidationStatus.VALIDATED,
    isDemo: true,
  },
  // ── Hacker ──
  {
    key: "hk1",
    fullName: "Dimas Prasetyo",
    email: "dimas.prasetyo@synthetic.example",
    major: "Ilmu Komputer",
    university: UNIV.B,
    role3h: Role3H.HACKER,
    headline: "Full-stack engineer (Next.js, Go, PostgreSQL)",
    bio: "Membangun 4 aplikasi web production-grade; finalis hackathon fintech 2026 (fiktif).",
    interests: ["fintech", "web3", "saas"],
    skills: [
      { name: "TypeScript/Next.js", score: 92 },
      { name: "Go", score: 81 },
      { name: "PostgreSQL", score: 85 },
      { name: "Payment Gateway Integration", score: 78 },
    ],
    links: [{ type: "github", url: "https://github.com/synthetic-dimas-dev", label: "GitHub" }],
  },
  {
    key: "hk2",
    fullName: "Nadia Kusumawati",
    email: "nadia.kusumawati@synthetic.example",
    major: "Teknik Informatika",
    university: UNIV.A,
    role3h: Role3H.HACKER,
    headline: "Mobile developer Flutter & Firebase",
    bio: "Fokus pada aplikasi mobile inklusif untuk UMKM dan petani.",
    interests: ["agritech", "fintech", "social-impact"],
    skills: [
      { name: "Flutter/Dart", score: 89 },
      { name: "Firebase", score: 84 },
      { name: "REST API", score: 80 },
      { name: "Offline-first Sync", score: 72 },
    ],
    links: [{ type: "github", url: "https://github.com/synthetic-nadia-mobile", label: "GitHub" }],
  },
  {
    key: "hk3",
    fullName: "Fajar Ramadhan",
    email: "fajar.ramadhan@synthetic.example",
    major: "Statistika & Sains Data",
    university: UNIV.C,
    role3h: Role3H.HACKER,
    headline: "ML engineer: computer vision & credit scoring",
    bio: "Membangun model credit scoring alternatif berbasis data transaksi sintetis.",
    interests: ["fintech", "ai", "healthtech"],
    skills: [
      { name: "Python/ML", score: 90 },
      { name: "Credit Scoring", score: 83 },
      { name: "FastAPI", score: 77 },
      { name: "MLOps", score: 68 },
    ],
    links: [{ type: "github", url: "https://github.com/synthetic-fajar-ml", label: "GitHub" }],
  },
  {
    key: "hk4",
    fullName: "Bayu Saputra",
    email: "bayu.saputra@synthetic.example",
    major: "Teknik Komputer",
    university: UNIV.D,
    role3h: Role3H.HACKER,
    headline: "IoT & embedded engineer untuk smart farming",
    bio: "Merancang sensor kelembapan tanah berbasis ESP32 dan dashboard real-time.",
    interests: ["agritech", "iot", "climate"],
    skills: [
      { name: "IoT/ESP32", score: 88 },
      { name: "Node.js", score: 74 },
      { name: "MQTT", score: 82 },
      { name: "Data Visualization", score: 70 },
    ],
    links: [{ type: "github", url: "https://github.com/synthetic-bayu-iot", label: "GitHub" }],
  },
  {
    key: "hk5",
    fullName: "Citra Lestari",
    email: "citra.lestari@synthetic.example",
    major: "Sistem Informasi",
    university: UNIV.B,
    role3h: Role3H.HACKER,
    headline: "Backend & cloud engineer (GCP, Kubernetes)",
    bio: "Senang merancang arsitektur serverless yang hemat biaya.",
    interests: ["saas", "fintech", "edtech"],
    skills: [
      { name: "Cloud Architecture", score: 84 },
      { name: "Kubernetes", score: 76 },
      { name: "Node.js/NestJS", score: 86 },
      { name: "Security", score: 73 },
    ],
    links: [{ type: "github", url: "https://github.com/synthetic-citra-cloud", label: "GitHub" }],
    status: ValidationStatus.UNVALIDATED,
  },
  // ── Hipster ──
  {
    key: "hp1",
    fullName: "Ayu Pertiwi",
    email: "ayu.pertiwi@synthetic.example",
    major: "Desain Komunikasi Visual",
    university: UNIV.A,
    role3h: Role3H.HIPSTER,
    headline: "Product designer — UX research & design system",
    bio: "Mendesain 6 aplikasi mobile end-to-end, termasuk dompet digital untuk pelajar (fiktif).",
    interests: ["fintech", "edtech", "social-impact"],
    skills: [
      { name: "Figma Prototyping", score: 93 },
      { name: "UX Research", score: 87 },
      { name: "Design System", score: 85 },
      { name: "Motion Design", score: 70 },
    ],
    links: [
      { type: "figma", url: "https://www.figma.com/community/file/synthetic-ayu-wallet", label: "Prototipe Dompet Digital" },
      { type: "dribbble", url: "https://dribbble.com/synthetic-ayu", label: "Dribbble" },
    ],
  },
  {
    key: "hp2",
    fullName: "Rizky Maulana",
    email: "rizky.maulana@synthetic.example",
    major: "Desain Produk",
    university: UNIV.C,
    role3h: Role3H.HIPSTER,
    headline: "UI designer & ilustrator brand identity",
    bio: "Membangun identitas visual untuk 10+ brand UMKM fiktif dalam studi kasus.",
    interests: ["agritech", "creative-economy", "fintech"],
    skills: [
      { name: "UI Design", score: 86 },
      { name: "Brand Identity", score: 90 },
      { name: "Illustration", score: 84 },
      { name: "Usability Testing", score: 66 },
    ],
    links: [{ type: "behance", url: "https://www.behance.net/synthetic-rizky", label: "Behance" }],
  },
  {
    key: "hp3",
    fullName: "Salsabila Putri",
    email: "salsabila.putri@synthetic.example",
    major: "Psikologi",
    university: UNIV.B,
    role3h: Role3H.HIPSTER,
    headline: "UX researcher & content designer",
    bio: "Menggabungkan psikologi perilaku dengan desain untuk meningkatkan literasi keuangan.",
    interests: ["fintech", "healthtech", "edtech"],
    skills: [
      { name: "UX Research", score: 91 },
      { name: "UX Writing", score: 88 },
      { name: "Figma Prototyping", score: 78 },
      { name: "Behavioral Design", score: 85 },
    ],
    links: [{ type: "figma", url: "https://www.figma.com/community/file/synthetic-salsa-literacy", label: "Studi Kasus Literasi Keuangan" }],
  },
  {
    key: "hp4",
    fullName: "Gilang Permana",
    email: "gilang.permana@synthetic.example",
    major: "Multimedia",
    university: UNIV.D,
    role3h: Role3H.HIPSTER,
    headline: "Motion & video creator untuk pitch produk",
    bio: "Membuat video demo produk dan animasi explainer untuk tim lomba.",
    interests: ["creative-economy", "agritech", "edtech"],
    skills: [
      { name: "Motion Design", score: 90 },
      { name: "Video Editing", score: 88 },
      { name: "UI Design", score: 72 },
      { name: "Storyboarding", score: 81 },
    ],
    links: [{ type: "dribbble", url: "https://dribbble.com/synthetic-gilang", label: "Dribbble" }],
  },
  {
    key: "hp5",
    fullName: "Maya Anggraini",
    email: "maya.anggraini@synthetic.example",
    major: "Arsitektur",
    university: UNIV.C,
    role3h: Role3H.HIPSTER,
    headline: "Service designer & information architect",
    bio: "Terbiasa memetakan customer journey layanan publik.",
    interests: ["govtech", "healthtech", "fintech"],
    skills: [
      { name: "Service Design", score: 84 },
      { name: "Information Architecture", score: 86 },
      { name: "Figma Prototyping", score: 80 },
      { name: "Workshop Facilitation", score: 77 },
    ],
    links: [{ type: "figma", url: "https://www.figma.com/community/file/synthetic-maya-journey", label: "Customer Journey Map" }],
    status: ValidationStatus.UNVALIDATED,
  },
  // ── Hustler ──
  {
    key: "hs1",
    fullName: "Andika Wirawan",
    email: "andika.wirawan@synthetic.example",
    major: "Agribisnis",
    university: UNIV.C,
    role3h: Role3H.HUSTLER,
    headline: "Go-to-market & partnership untuk agritech",
    bio: "Pengalaman validasi pasar dengan 40 responden petani (data sintetis).",
    interests: ["agritech", "supply-chain", "social-impact"],
    skills: [
      { name: "Market Validation", score: 87 },
      { name: "Partnership", score: 83 },
      { name: "Pitching", score: 80 },
      { name: "Financial Projection", score: 71 },
    ],
    links: [{ type: "proposal", url: "https://docs.example/synthetic/andika-agri-gtm.pdf", label: "Strategi GTM Agritech" }],
  },
  {
    key: "hs2",
    fullName: "Laras Wulandari",
    email: "laras.wulandari@synthetic.example",
    major: "Ekonomi Pembangunan",
    university: UNIV.A,
    role3h: Role3H.HUSTLER,
    headline: "Analis kebijakan & riset dampak ekonomi digital",
    bio: "Menyusun kajian dampak inklusi keuangan pada UMKM (studi fiktif).",
    interests: ["fintech", "govtech", "social-impact"],
    skills: [
      { name: "Market Research", score: 88 },
      { name: "Impact Measurement", score: 85 },
      { name: "Business Writing", score: 84 },
      { name: "Pitching", score: 73 },
    ],
    links: [{ type: "proposal", url: "https://docs.example/synthetic/laras-impact-study.pdf", label: "Kajian Inklusi Keuangan" }],
  },
  {
    key: "hs3",
    fullName: "Yoga Firmansyah",
    email: "yoga.firmansyah@synthetic.example",
    major: "Manajemen",
    university: UNIV.B,
    role3h: Role3H.HUSTLER,
    headline: "Growth marketer & community builder",
    bio: "Mengelola komunitas 2.000 anggota (fiktif) dan kampanye akuisisi pengguna.",
    interests: ["edtech", "fintech", "creative-economy"],
    skills: [
      { name: "Growth Marketing", score: 89 },
      { name: "Community Building", score: 86 },
      { name: "Pitching", score: 82 },
      { name: "Business Model Canvas", score: 75 },
    ],
    links: [{ type: "pitch_deck", url: "https://slides.example/synthetic/yoga-growth-deck", label: "Growth Pitch Deck" }],
  },
  {
    key: "hs4",
    fullName: "Intan Permatasari",
    email: "intan.permatasari@synthetic.example",
    major: "Akuntansi",
    university: UNIV.D,
    role3h: Role3H.HUSTLER,
    headline: "Financial modeler & unit economics",
    bio: "Menyusun proyeksi keuangan 3 tahun untuk proposal startup lomba.",
    interests: ["fintech", "saas", "supply-chain"],
    skills: [
      { name: "Financial Projection", score: 91 },
      { name: "Unit Economics", score: 87 },
      { name: "Business Model Canvas", score: 79 },
      { name: "Pitching", score: 70 },
    ],
    links: [{ type: "proposal", url: "https://docs.example/synthetic/intan-financial-model.xlsx", label: "Model Keuangan" }],
  },
];

// ───────────────────────── Data Mentor (fiktif) ─────────────────────────

interface MentorSeed {
  key: string;
  fullName: string;
  email: string;
  title: string;
  organization: string;
  bio: string;
  expertiseTags: string[];
  weekly: { day: number; start: string; end: string }[];
  isDemo?: boolean;
  rating: number;
}

const mentors: MentorSeed[] = [
  {
    key: "demo",
    fullName: "Dr. Sinta Maharani (Demo)",
    email: "demo.mentor@comatch.example",
    title: "Dosen Kewirausahaan Digital",
    organization: UNIV.A,
    bio: "Pembina 30+ tim lomba bisnis & fintech (fiktif). Fokus pada business model, validasi pasar, dan pitching ke investor.",
    expertiseTags: ["bisnis", "fintech", "pitching", "business-model", "startup"],
    weekly: [
      { day: 1, start: "19:00", end: "21:00" },
      { day: 3, start: "19:00", end: "21:00" },
      { day: 5, start: "15:00", end: "17:00" },
      { day: 6, start: "09:00", end: "12:00" },
    ],
    isDemo: true,
    rating: 4.9,
  },
  {
    key: "m2",
    fullName: "Hendra Gunawan, M.Kom.",
    email: "hendra.gunawan@mentor.synthetic.example",
    title: "Principal Software Engineer",
    organization: "PT Awan Teknologi Fiktif",
    bio: "Arsitek sistem pembayaran skala jutaan transaksi (fiktif). Mentor teknis untuk arsitektur cloud & keamanan.",
    expertiseTags: ["software-engineering", "cloud", "fintech", "security", "ai"],
    weekly: [
      { day: 2, start: "20:00", end: "22:00" },
      { day: 4, start: "20:00", end: "22:00" },
      { day: 7, start: "10:00", end: "12:00" },
    ],
    rating: 4.8,
  },
  {
    key: "m3",
    fullName: "Kirana Dewi, S.Ds.",
    email: "kirana.dewi@mentor.synthetic.example",
    title: "Lead Product Designer",
    organization: "Studio Rupa Digital (fiktif)",
    bio: "Memimpin desain produk super-app fiktif. Ahli UX research, design system, dan usability testing.",
    expertiseTags: ["ui/ux", "design-system", "ux-research", "figma"],
    weekly: [
      { day: 2, start: "19:00", end: "21:00" },
      { day: 6, start: "13:00", end: "16:00" },
    ],
    rating: 4.9,
  },
  {
    key: "m4",
    fullName: "Prof. Bambang Hartono",
    email: "bambang.hartono@mentor.synthetic.example",
    title: "Guru Besar Agribisnis",
    organization: UNIV.C,
    bio: "Peneliti rantai pasok pangan dan inovasi pertanian presisi (profil fiktif).",
    expertiseTags: ["agritech", "riset-pasar", "supply-chain", "bisnis"],
    weekly: [
      { day: 1, start: "13:00", end: "15:00" },
      { day: 4, start: "13:00", end: "15:00" },
    ],
    rating: 4.7,
  },
  {
    key: "m5",
    fullName: "Rani Oktaviani, M.Sc.",
    email: "rani.oktaviani@mentor.synthetic.example",
    title: "Senior Data Scientist",
    organization: "Lab Analitika Nusantara (fiktif)",
    bio: "Membangun model risiko kredit & deteksi fraud. Mentor untuk data science dan machine learning.",
    expertiseTags: ["data-science", "machine-learning", "ai", "fintech"],
    weekly: [
      { day: 3, start: "20:00", end: "22:00" },
      { day: 7, start: "15:00", end: "18:00" },
    ],
    rating: 4.8,
  },
  {
    key: "m6",
    fullName: "Tommy Wijaya",
    email: "tommy.wijaya@mentor.synthetic.example",
    title: "Founder & Product Manager",
    organization: "Startup Lumbung Kopi (fiktif)",
    bio: "Serial founder (fiktif) dengan pengalaman go-to-market dan fundraising tahap awal.",
    expertiseTags: ["product-management", "go-to-market", "startup", "pitching", "bisnis"],
    weekly: [
      { day: 5, start: "19:30", end: "21:30" },
      { day: 6, start: "19:00", end: "21:00" },
    ],
    rating: 4.6,
  },
];

// ───────────────────────── Main ─────────────────────────

async function reset() {
  // Urutan aman terhadap foreign key.
  await prisma.scheduledReminder.deleteMany();
  await prisma.sessionMaterial.deleteMany();
  await prisma.mentorshipSession.deleteMany();
  await prisma.competitionMilestone.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.agentApproval.deleteMany();
  await prisma.team.deleteMany();
  await prisma.agentRun.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.mentor.deleteMany();
  await prisma.studentProfile.deleteMany();
  await prisma.user.deleteMany();
}

async function createUser(params: {
  email: string;
  fullName: string;
  roleType: RoleType;
  major?: string;
  university?: string;
  isDemo?: boolean;
  passwordHash: string;
}) {
  return prisma.user.create({
    data: {
      email: params.email,
      fullName: params.fullName,
      roleType: params.roleType,
      major: params.major,
      university: params.university,
      isDemo: params.isDemo ?? false,
      passwordHash: params.passwordHash,
      avatarUrl: `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(params.fullName)}`,
    },
  });
}

async function main() {
  console.log("🌱 Seeding CoMatch (100% data sintetis)…");
  await reset();

  const [demoHash, seedHash] = await Promise.all([
    bcrypt.hash(DEMO_PASSWORD, 10),
    bcrypt.hash(SEED_PASSWORD, 10),
  ]);

  // ── Mahasiswa ──
  const studentIds: Record<string, string> = {};
  for (const s of students) {
    const status = s.status ?? ValidationStatus.VALIDATED;
    const validated = status === ValidationStatus.VALIDATED;
    const user = await createUser({
      email: s.email,
      fullName: s.fullName,
      roleType: "STUDENT",
      major: s.major,
      university: s.university,
      isDemo: s.isDemo,
      passwordHash: s.isDemo ? demoHash : seedHash,
    });
    await prisma.studentProfile.create({
      data: {
        userId: user.id,
        role3h: s.role3h,
        headline: s.headline,
        bio: s.bio,
        interests: s.interests,
        linkedinUrl: `https://www.linkedin.com/in/synthetic-${s.key}-comatch`,
        cvUrl: `https://docs.example/synthetic/cv-${s.key}.pdf`,
        portfolioLinks: s.links as unknown as Prisma.InputJsonValue,
        aiValidatedSkills: validated ? aiSkills(s) : Prisma.DbNull,
        skillScore: validated ? skillScore(s.skills) : 0,
        validationStatus: status,
        validatedAt: validated ? new Date(Date.now() - 3 * DAY) : null,
      },
    });
    studentIds[s.key] = user.id;
  }

  // ── Mentor ──
  const mentorIds: Record<string, string> = {}; // key → mentors.id
  const mentorUserIds: Record<string, string> = {}; // key → users.id
  for (const m of mentors) {
    const user = await createUser({
      email: m.email,
      fullName: m.fullName,
      roleType: "MENTOR",
      university: m.organization,
      isDemo: m.isDemo,
      passwordHash: m.isDemo ? demoHash : seedHash,
    });
    const mentor = await prisma.mentor.create({
      data: {
        userId: user.id,
        title: m.title,
        organization: m.organization,
        bio: m.bio,
        expertiseTags: m.expertiseTags,
        availabilitySchedule: { timezone: "Asia/Jakarta", weekly: m.weekly },
        sessionDurationMinutes: 60,
        rating: m.rating,
      },
    });
    mentorIds[m.key] = mentor.id;
    mentorUserIds[m.key] = user.id;
  }

  // ── Tim contoh (sudah terkunci) — Hackathon AgriTech ──
  const team = await prisma.team.create({
    data: {
      name: "Tim Lumbung Data",
      competitionName: "Hackathon AgriTech Nusantara 2027 (fiktif)",
      competitionCategory: "agritech",
      description: "Platform prediksi panen & marketplace hasil tani berbasis sensor IoT.",
      status: "ACTIVE",
      leaderId: studentIds.hs1,
      members: {
        create: [
          { userId: studentIds.hs1, assignedRole3h: "HUSTLER", memberStatus: "ACCEPTED", matchScore: 87 },
          { userId: studentIds.hk4, assignedRole3h: "HACKER", memberStatus: "ACCEPTED", matchScore: 85 },
          { userId: studentIds.hp2, assignedRole3h: "HIPSTER", memberStatus: "ACCEPTED", matchScore: 83 },
        ],
      },
    },
  });

  // Sesi selesai (dengan materi)
  const completed = await prisma.mentorshipSession.create({
    data: {
      teamId: team.id,
      mentorId: mentorIds.m4,
      requestedById: studentIds.hs1,
      topic: "Validasi masalah petani & sizing pasar",
      agenda: "Review hasil wawancara, TAM/SAM/SOM, prioritas fitur MVP.",
      scheduledAt: daysFromNow(-5, 13),
      status: "COMPLETED",
      mentorNote: "Fokuskan MVP pada prediksi panen; marketplace di fase 2.",
    },
  });
  await prisma.mentorshipSession.update({
    where: { id: completed.id },
    data: { jitsiRoomUrl: jitsiUrl(completed.id) },
  });
  await prisma.sessionMaterial.createMany({
    data: [
      {
        sessionId: completed.id,
        title: "Template TAM-SAM-SOM",
        fileUrl: "https://docs.example/synthetic/materi/tam-sam-som-template.pdf",
        description: "Kerangka perhitungan ukuran pasar untuk proposal lomba.",
      },
      {
        sessionId: completed.id,
        title: "Checklist Wawancara Pengguna",
        fileUrl: "https://docs.example/synthetic/materi/user-interview-checklist.pdf",
        description: "20 pertanyaan validasi masalah tanpa bias.",
      },
    ],
  });

  // Sesi terjadwal (Jitsi aktif) dengan mentor demo — 2 hari lagi
  const scheduled = await prisma.mentorshipSession.create({
    data: {
      teamId: team.id,
      mentorId: mentorIds.demo,
      requestedById: studentIds.hs1,
      topic: "Review model bisnis & strategi monetisasi",
      agenda: "Revenue stream, unit economics, dan narasi pitch.",
      scheduledAt: daysFromNow(2, 19),
      status: "SCHEDULED",
    },
  });
  await prisma.mentorshipSession.update({
    where: { id: scheduled.id },
    data: { jitsiRoomUrl: jitsiUrl(scheduled.id) },
  });

  // Permintaan sesi menunggu persetujuan mentor demo (muncul di inbox Mentor)
  await prisma.mentorshipSession.create({
    data: {
      teamId: team.id,
      mentorId: mentorIds.demo,
      requestedById: studentIds.hs1,
      topic: "Simulasi pitching di depan juri",
      agenda: "Latihan pitch 5 menit + sesi tanya jawab juri.",
      scheduledAt: daysFromNow(4, 19),
      status: "PENDING_APPROVAL",
    },
  });

  // Milestone tim contoh
  const milestoneSeed = [
    { title: "Registrasi Tim", days: -10, status: "DONE" as const },
    { title: "Pengumpulan Abstrak", days: -2, status: "DONE" as const },
    { title: "Draf Proposal & Prototipe", days: 6, status: "IN_PROGRESS" as const },
    { title: "Finalisasi Pitch Deck", days: 14, status: "TODO" as const },
    { title: "Final Pitching", days: 21, status: "TODO" as const },
  ];
  await prisma.competitionMilestone.createMany({
    data: milestoneSeed.map((m, i) => ({
      teamId: team.id,
      competitionName: team.competitionName,
      title: m.title,
      dueDate: daysFromNow(m.days, 23, 59),
      status: m.status,
      orderIndex: i,
    })),
  });

  // ── Notifikasi ──
  await prisma.notification.createMany({
    data: [
      {
        userId: studentIds.demo,
        title: "Selamat datang di CoMatch 👋",
        message: "Coba Agentic Command Center: minta agen membentuk tim 3H, mencari mentor, dan menyusun milestone lomba.",
        type: "INFO",
        link: "/dashboard",
      },
      {
        userId: studentIds.demo,
        title: "Portofolio tervalidasi",
        message: "Skill vector Hustler Anda berhasil divalidasi (skor 83/100).",
        type: "AGENT",
        link: "/onboarding",
      },
      {
        userId: mentorUserIds.demo,
        title: "Permintaan sesi baru",
        message: "Tim Lumbung Data meminta sesi “Simulasi pitching di depan juri”. Tinjau di Approval Gate.",
        type: "SESSION",
        link: "/mentor",
      },
      {
        userId: mentorUserIds.demo,
        title: "Sesi terjadwal",
        message: "Sesi “Review model bisnis & strategi monetisasi” dengan Tim Lumbung Data sudah terjadwal.",
        type: "SESSION",
        link: "/mentor",
      },
    ],
  });

  const counts = {
    users: await prisma.user.count(),
    students: await prisma.studentProfile.count(),
    mentors: await prisma.mentor.count(),
    teams: await prisma.team.count(),
    sessions: await prisma.mentorshipSession.count(),
    milestones: await prisma.competitionMilestone.count(),
  };
  console.log("✅ Seed selesai:", counts);
  console.log(`🔑 Demo login → ${students[0].email} / ${mentors[0].email} (password: ${DEMO_PASSWORD})`);
}

main()
  .catch((err) => {
    console.error("❌ Seed gagal:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
