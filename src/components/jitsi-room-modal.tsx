"use client";

import { Bell, Check, Clock, ExternalLink, Video, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface SessionReminderItem {
  id: string;
  type: string;
  sendAt: string;
  status: string;
  sentAt: string | null;
  idempotencyKey: string;
}

const REMINDER_LABELS: Record<string, string> = {
  SESSION_24H: "H-24 Jam",
  SESSION_1H: "H-1 Jam",
  SESSION_10M: "H-10 Menit",
  MILESTONE_24H: "H-24 Jam",
};

function formatShortWIB(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

export function ReminderTimeline({ reminders }: { reminders?: SessionReminderItem[] }) {
  if (!reminders || reminders.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 pt-1">
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#71717A]">
        <Bell className="h-3 w-3" />
        Pengingat:
      </span>
      {reminders.map((r) => (
        <span
          key={r.id}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#FAFAFB] px-2 py-0.5 text-[11px] text-[#3F3F46] tabular-nums"
        >
          {r.status === "SENT" ? (
            <Check className="h-3 w-3 text-[#059669]" />
          ) : (
            <Clock className="h-3 w-3 text-[#71717A]" />
          )}
          <strong className="font-medium text-[#09090B]">{REMINDER_LABELS[r.type] ?? r.type}</strong>
          <span className="text-[#71717A]">{formatShortWIB(r.sendAt)}</span>
        </span>
      ))}
    </div>
  );
}

export function JitsiRoomModal({
  roomUrl,
  topic,
  onClose,
}: {
  roomUrl: string | null;
  topic: string;
  onClose: () => void;
}) {
  if (!roomUrl) return null;

  const embedUrl = `${roomUrl}#config.prejoinPageEnabled=true&config.startWithAudioMuted=true`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Ruang Sesi Jitsi Meet"
    >
      <div className="flex h-[84vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0B0C0F] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3 text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            <Video className="h-4 w-4 shrink-0 text-[#34D399]" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{topic}</p>
              <p className="truncate font-mono text-[11px] text-[#71717A]">{roomUrl}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a href={roomUrl} target="_blank" rel="noreferrer">
              <Button
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 border-white/15 bg-white/5 text-xs text-white hover:bg-white/10 hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Tab Baru
              </Button>
            </a>
            <Button
              size="icon"
              variant="ghost"
              onClick={onClose}
              className="h-8 w-8 text-[#A1A1AA] hover:bg-white/10 hover:text-white"
              aria-label="Tutup ruang Jitsi"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="relative flex-1 bg-black">
          <iframe
            src={embedUrl}
            title={`Jitsi Meet - ${topic}`}
            allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write"
            className="h-full w-full border-0"
          />
        </div>
      </div>
    </div>
  );
}
