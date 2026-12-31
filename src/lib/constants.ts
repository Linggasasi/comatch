/**
 * Konstanta bersama. Akun demo memakai domain `.example` (RFC 2606) —
 * dijamin fiktif dan tidak pernah merujuk ke orang sungguhan.
 */
export const DEMO_PASSWORD = "CoMatchDemo2026!";

export const DEMO_ACCOUNTS = {
  STUDENT: {
    email: "demo.mahasiswa@comatch.example",
    label: "Mahasiswa (Hustler)",
  },
  MENTOR: {
    email: "demo.mentor@comatch.example",
    label: "Mentor (Bisnis & Fintech)",
  },
} as const;

export type DemoRole = keyof typeof DEMO_ACCOUNTS;

export const SESSION_COOKIE = "comatch_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 hari

export const ROLE_3H_META = {
  HACKER: { label: "Hacker", desc: "Teknis / Engineer", emoji: "💻" },
  HIPSTER: { label: "Hipster", desc: "Desain / Kreatif", emoji: "🎨" },
  HUSTLER: { label: "Hustler", desc: "Bisnis / Strategi", emoji: "📈" },
} as const;
