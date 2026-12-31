export interface IcsEventInput {
  uid: string;
  title: string;
  description: string;
  location: string;
  startAt: Date;
  durationMinutes?: number;
  organizerName?: string;
  organizerEmail?: string;
}

function formatUtcIcsDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/**
 * Menghasilkan file kalender `.ics` (RFC 5545) lengkap dengan alarm pengingat H-10 menit.
 */
export function generateIcsContent(input: IcsEventInput): string {
  const duration = input.durationMinutes ?? 60;
  const endAt = new Date(input.startAt.getTime() + duration * 60_000);
  const now = new Date();

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CoMatch//Tech League 2026//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(input.uid)}@comatch.app`,
    `DTSTAMP:${formatUtcIcsDate(now)}`,
    `DTSTART:${formatUtcIcsDate(input.startAt)}`,
    `DTEND:${formatUtcIcsDate(endAt)}`,
    `SUMMARY:${escapeIcsText(input.title)}`,
    `DESCRIPTION:${escapeIcsText(input.description)}`,
    `LOCATION:${escapeIcsText(input.location)}`,
    `URL:${input.location}`,
  ];

  if (input.organizerEmail) {
    const cn = escapeIcsText(input.organizerName ?? "CoMatch");
    lines.push(`ORGANIZER;CN=${cn}:mailto:${input.organizerEmail}`);
  }

  lines.push(
    "BEGIN:VALARM",
    "TRIGGER:-PT10M",
    "ACTION:DISPLAY",
    `DESCRIPTION:Pengingat: ${escapeIcsText(input.title)} dimulai 10 menit lagi`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  );

  return lines.join("\r\n") + "\r\n";
}
