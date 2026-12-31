import "server-only";
import { Resend } from "resend";
import { generateIcsContent } from "@/lib/ics";

interface EmailResult {
  ok: boolean;
  skipped?: boolean;
  id?: string;
  error?: string;
}

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return null;
  return new Resend(apiKey);
}

function getFromAddress(): string {
  return process.env.EMAIL_FROM?.trim() || "CoMatch <onboarding@resend.dev>";
}

/**
 * Jangan kirim email sungguhan ke alamat `.example` (RFC 2606 sintetis)
 * agar tidak memicu bounce di Resend saat live demo.
 */
function isSyntheticEmail(email: string): boolean {
  return email.toLowerCase().endsWith(".example");
}

export async function sendSessionScheduledEmail(params: {
  to: string[];
  sessionId: string;
  topic: string;
  teamName: string;
  mentorName: string;
  scheduledAt: Date;
  durationMinutes: number;
  jitsiRoomUrl: string;
}): Promise<EmailResult> {
  const client = getResendClient();
  const realRecipients = params.to.filter((addr) => !isSyntheticEmail(addr));

  const icsContent = generateIcsContent({
    uid: `comatch-session-${params.sessionId}`,
    title: `[CoMatch] Mentoring: ${params.topic}`,
    description: `Sesi mentoring tim ${params.teamName} bersama ${params.mentorName}.\nLink Jitsi Meet: ${params.jitsiRoomUrl}`,
    location: params.jitsiRoomUrl,
    startAt: params.scheduledAt,
    durationMinutes: params.durationMinutes,
    organizerName: params.mentorName,
    organizerEmail: "noreply@comatch.example",
  });

  if (!client || realRecipients.length === 0) {
    console.info(
      `[email] Simulasi kirim undangan sesi ${params.sessionId} ke ${params.to.join(", ")} (Jitsi: ${params.jitsiRoomUrl})`,
    );
    return { ok: true, skipped: true };
  }

  try {
    const formattedDate = params.scheduledAt.toLocaleString("id-ID", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    });

    const { data, error } = await client.emails.send({
      from: getFromAddress(),
      to: realRecipients,
      subject: `[CoMatch] Jadwal Mentoring Disetujui: ${params.topic}`,
      html: `
        <div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;color:#0f172a">
          <h2 style="margin-bottom:8px">Sesi Mentoring Terjadwal 🎉</h2>
          <p>Halo Tim <strong>${params.teamName}</strong>,</p>
          <p>Mentor <strong>${params.mentorName}</strong> telah menyetujui sesi bimbingan Anda:</p>
          <ul>
            <li><strong>Topik:</strong> ${params.topic}</li>
            <li><strong>Waktu:</strong> ${formattedDate} WIB (${params.durationMinutes} menit)</li>
            <li><strong>Ruang Jitsi Meet:</strong> <a href="${params.jitsiRoomUrl}">${params.jitsiRoomUrl}</a></li>
          </ul>
          <p>Lampiran kalender <code>.ics</code> tersedia pada email ini.</p>
        </div>
      `,
      attachments: [
        {
          filename: `comatch-session-${params.sessionId}.ics`,
          content: Buffer.from(icsContent, "utf-8"),
        },
      ],
    });

    if (error) {
      console.warn("[email] Resend error:", error.message);
      return { ok: false, error: error.message };
    }
    return { ok: true, id: data?.id };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal mengirim email";
    console.warn("[email] Exception:", message);
    return { ok: false, error: message };
  }
}

export async function sendReminderEmail(params: {
  to: string;
  subject: string;
  bodyText: string;
  actionUrl?: string;
}): Promise<EmailResult> {
  const client = getResendClient();
  if (!client || isSyntheticEmail(params.to)) {
    console.info(`[email] Simulasi reminder ke ${params.to}: ${params.subject}`);
    return { ok: true, skipped: true };
  }

  try {
    const { data, error } = await client.emails.send({
      from: getFromAddress(),
      to: [params.to],
      subject: params.subject,
      html: `
        <div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;color:#0f172a">
          <h3>${params.subject}</h3>
          <p>${params.bodyText}</p>
          ${params.actionUrl ? `<p><a href="${params.actionUrl}">Buka di CoMatch →</a></p>` : ""}
        </div>
      `,
    });

    if (error) return { ok: false, error: error.message };
    return { ok: true, id: data?.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unknown email error" };
  }
}
