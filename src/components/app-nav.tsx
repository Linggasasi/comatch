"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Bot,
  Video,
  CheckCheck,
  Flag,
  GraduationCap,
  LogOut,
  RefreshCw,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface NavUser {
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
          { href: "/dashboard", label: "Agentic Center", icon: Bot },
          { href: "/milestones", label: "Milestone", icon: Flag },
        ]
      : [
          { href: "/dashboard", label: "Command Center", icon: Bot },
          { href: "/onboarding", label: "Profil 3H", icon: UserCheck },
          { href: "/mentoring", label: "Mentoring & Jitsi", icon: Video },
          { href: "/milestones", label: "Milestone", icon: Flag },
        ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href={user.roleType === "MENTOR" ? "/mentor" : "/dashboard"}
            className="flex items-center gap-2 font-bold tracking-tight text-slate-900"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-lg">CoMatch</span>
            <Badge variant="secondary" className="hidden text-[10px] sm:inline-flex">
              Agentic 3H
            </Badge>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSwitchDemo}
            disabled={switching}
            className="hidden gap-1.5 text-xs sm:inline-flex"
            title="Beralih cepat antara Demo Mahasiswa dan Demo Mentor"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${switching ? "animate-spin" : ""}`} />
            {user.roleType === "MENTOR" ? "Switch ke Mahasiswa" : "Switch ke Mentor"}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="ghost" size="icon" className="relative" aria-label="Notifikasi" />
              }
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              <DropdownMenuLabel className="flex items-center justify-between">
                <span>Notifikasi</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="inline-flex items-center gap-1 text-xs font-normal text-indigo-600 hover:underline"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Tandai dibaca
                  </button>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {notifications.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-slate-500">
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
                        !n.isRead ? "bg-indigo-50/50" : ""
                      }`}
                    >
                      <span className="text-xs font-semibold text-slate-900">{n.title}</span>
                      <span className="line-clamp-2 text-xs text-slate-600">{n.message}</span>
                    </DropdownMenuItem>
                  ))}
                </div>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="hidden text-right lg:block">
            <p className="text-xs font-semibold text-slate-900 leading-tight">{user.fullName}</p>
            <p className="text-[11px] text-slate-500">{user.roleType}</p>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            title="Keluar"
            aria-label="Keluar"
          >
            <LogOut className="h-4 w-4 text-slate-600" />
          </Button>
        </div>
      </div>

      {/* Mobile navigation bar */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-3 py-1.5 md:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                active ? "bg-indigo-50 text-indigo-700" : "text-slate-600"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
