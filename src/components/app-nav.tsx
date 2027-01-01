"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Bell,
  CheckCheck,
  Command,
  Flag,
  GraduationCap,
  LogOut,
  UserCheck,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface NavUser {
  id: string;
  fullName: string;
  email: string;
  roleType: "STUDENT" | "MENTOR" | "ADMIN";
  isDemo: boolean;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export function AppNav({ user }: { user: NavUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchNotif = async () => {
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          notifications: NotificationItem[];
          unreadCount: number;
        };
        setNotifications(data.notifications ?? []);
        setUnreadCount(data.unreadCount ?? 0);
      } catch {
        // silent polling error
      }
    };
    void fetchNotif();
    const timer = setInterval(() => {
      void fetchNotif();
    }, 15_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [pathname]);

  const markAllRead = async () => {
    try {
      await fetch("/api/notifications", { method: "PATCH" });
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      toast.error("Gagal menandai notifikasi.");
    }
  };

  const handleSwitchDemo = async () => {
    const targetRole = user.roleType === "MENTOR" ? "STUDENT" : "MENTOR";
    setSwitching(true);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: targetRole }),
      });
      const data = (await res.json()) as { redirectTo?: string; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Gagal beralih akun demo.");
        return;
      }
      toast.success(
        targetRole === "MENTOR"
          ? "Beralih ke Akun Demo Mentor"
          : "Beralih ke Akun Demo Mahasiswa",
      );
      router.push(data.redirectTo ?? "/dashboard");
      router.refresh();
    } catch {
      toast.error("Gagal beralih akun demo.");
    } finally {
      setSwitching(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const navItems =
    user.roleType === "MENTOR"
      ? [
          { href: "/mentor", label: "Portal Mentor", icon: GraduationCap },
          { href: "/dashboard", label: "Agentic Desk", icon: Command },
          { href: "/milestones", label: "Milestone", icon: Flag },
        ]
      : [
          { href: "/dashboard", label: "Agentic Desk", icon: Command },
          { href: "/onboarding", label: "Profil 3H", icon: UserCheck },
          { href: "/mentoring", label: "Mentoring", icon: Video },
          { href: "/milestones", label: "Milestone", icon: Flag },
        ];

  const initials = user.fullName
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden w-[236px] shrink-0 flex-col border-r border-[#E5E5EA] bg-[#F5F5F7] md:flex">
        {/* Brand Header */}
        <div className="flex h-13 items-center justify-between border-b border-[#E5E5EA] px-4">
          <Link
            href={user.roleType === "MENTOR" ? "/mentor" : "/dashboard"}
            className="flex items-center gap-2.5 text-[#1D1D1F]"
          >
            <BrandMark size={22} />
            <span className="text-[15px] font-semibold tracking-[-0.02em]">CoMatch</span>
          </Link>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative h-7 w-7 text-[#6E6E73] hover:bg-black/[0.05] hover:text-[#1D1D1F]"
                  aria-label="Notifikasi"
                />
              }
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#0071E3] px-1 text-[9px] font-semibold text-white">
                  {unreadCount}
                </span>
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="right" className="w-80 border-[#E5E5EA] bg-white">
              <DropdownMenuLabel className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1D1D1F]">Notifikasi</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="inline-flex items-center gap-1 font-medium text-[#0071E3] hover:underline"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Tandai dibaca
                  </button>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {notifications.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-[#6E6E73]">
                  Belum ada notifikasi.
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto">
                  {notifications.slice(0, 8).map((n) => (
                    <DropdownMenuItem
                      key={n.id}
                      onClick={() => {
                        if (n.link) router.push(n.link);
                      }}
                      className={`flex flex-col items-start gap-0.5 py-2.5 ${
                        !n.isRead ? "bg-[#F5F5F7]" : ""
                      }`}
                    >
                      <span className="text-xs font-medium text-[#1D1D1F]">{n.title}</span>
                      <span className="line-clamp-2 text-xs text-[#6E6E73]">{n.message}</span>
                    </DropdownMenuItem>
                  ))}
                </div>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 space-y-1 px-2.5 py-3">
          <p className="px-2.5 pb-1.5 text-[11px] font-medium text-[#6E6E73]">Menu</p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                  active
                    ? "bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                    : "text-[#6E6E73] hover:bg-black/[0.04] hover:text-[#1D1D1F]"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-[#0071E3]" : "text-[#6E6E73]"}`} />
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Bottom Demo Switcher & Account */}
        <div className="space-y-2.5 border-t border-[#E5E5EA] p-3">
          <button
            type="button"
            onClick={handleSwitchDemo}
            disabled={switching}
            className="flex w-full items-center justify-between rounded-lg border border-[#D2D2D7] bg-white px-3 py-2 text-left text-xs font-medium text-[#1D1D1F] transition hover:bg-[#FAFAFC]"
            title="Beralih cepat antara Demo Mahasiswa dan Demo Mentor"
          >
            <span className="flex items-center gap-2">
              <ArrowLeftRight className={`h-3.5 w-3.5 text-[#0071E3] ${switching ? "animate-spin" : ""}`} />
              {user.roleType === "MENTOR" ? "Switch ke Mahasiswa" : "Switch ke Mentor"}
            </span>
          </button>

          <div className="flex items-center justify-between gap-2 px-1 pt-0.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1D1D1F] text-[11px] font-semibold text-white">
                {initials || "CM"}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#1D1D1F]">{user.fullName}</p>
                <p className="truncate text-[11px] text-[#6E6E73]">
                  {user.roleType === "MENTOR" ? "Mentor" : "Mahasiswa"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              aria-label="Keluar"
              className="rounded-md p-1.5 text-[#6E6E73] transition hover:bg-black/[0.05] hover:text-[#1D1D1F]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-white md:hidden">
        <div className="flex h-12 items-center justify-between px-4">
          <Link
            href={user.roleType === "MENTOR" ? "/mentor" : "/dashboard"}
            className="flex items-center gap-2 font-semibold text-[#09090B]"
          >
            <BrandMark size={22} />
            <span className="text-sm">CoMatch</span>
          </Link>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              onClick={handleSwitchDemo}
              disabled={switching}
              className="h-7 gap-1 px-2 text-[11px]"
            >
              <ArrowLeftRight className="h-3 w-3" />
              {user.roleType === "MENTOR" ? "Mahasiswa" : "Mentor"}
            </Button>
            <Button variant="ghost" size="icon" onClick={handleLogout} className="h-7 w-7">
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
        <nav className="flex items-center gap-1 overflow-x-auto border-t border-[#F1F2F5] px-3 py-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                  active ? "bg-[#09090B] text-white" : "text-[#52525B]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>
    </>
  );
}
