import { randomBytes } from "node:crypto";

/**
 * Generate URL ruang konferensi Jitsi Meet unik sesuai spesifikasi AGENTS.md:
 * `https://meet.jit.si/CoMatch-{sessionId}-{shortToken}`
 */
export function generateJitsiRoomUrl(sessionId: string): string {
  const safeId = sessionId.replace(/[^a-zA-Z0-9_-]/g, "");
  const shortToken = randomBytes(4).toString("hex");
  return `https://meet.jit.si/CoMatch-${safeId}-${shortToken}`;
}

/**
 * Tombol "Masuk Sesi" aktif mulai 10 menit sebelum jadwal hingga sesi selesai (+15 menit buffer).
 */
export function getSessionJoinState(
  scheduledAt: Date | string,
  durationMinutes = 60,
  now = new Date(),
): { canJoin: boolean; reason: string; minutesUntilStart: number } {
  const start = typeof scheduledAt === "string" ? new Date(scheduledAt) : scheduledAt;
  const diffMs = start.getTime() - now.getTime();
  const minutesUntilStart = Math.ceil(diffMs / 60_000);
  const endMs = start.getTime() + (durationMinutes + 15) * 60_000;

  if (now.getTime() > endMs) {
    return { canJoin: false, reason: "Sesi telah berakhir", minutesUntilStart };
  }
  if (diffMs <= 10 * 60_000) {
    return { canJoin: true, reason: "Ruang Jitsi Meet siap dimasuki", minutesUntilStart };
  }
  return {
    canJoin: false,
    reason: `Aktif 10 menit sebelum mulai (${minutesUntilStart} menit lagi)`,
    minutesUntilStart,
  };
}
