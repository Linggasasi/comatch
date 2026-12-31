import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";

const schema = z.object({
  fullName: z.string().min(2, "Nama minimal 2 karakter."),
  email: z.string().email("Format email tidak valid."),
  password: z.string().min(6, "Password minimal 6 karakter."),
  roleType: z.enum(["STUDENT", "MENTOR"]).default("STUDENT"),
  major: z.string().optional(),
  university: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Input tidak valid." },
        { status: 400 },
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "Email sudah terdaftar." }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        fullName: parsed.data.fullName.trim(),
        roleType: parsed.data.roleType,
        major: parsed.data.major?.trim() || null,
        university: parsed.data.university?.trim() || null,
        avatarUrl: `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(parsed.data.fullName)}`,
        ...(parsed.data.roleType === "MENTOR"
          ? {
              mentor: {
                create: {
                  bio: "Mentor CoMatch baru — silakan lengkapi bio dan jadwal ketersediaan.",
                  expertiseTags: ["startup", "bisnis"],
                  availabilitySchedule: {
                    timezone: "Asia/Jakarta",
                    weekly: [{ day: 3, start: "19:00", end: "21:00" }],
                  },
                },
              },
            }
          : {}),
      },
    });

    await createSession({
      sub: user.id,
      role: user.roleType,
      name: user.fullName,
      email: user.email,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        roleType: user.roleType,
      },
      redirectTo: user.roleType === "MENTOR" ? "/mentor" : "/onboarding",
    });
  } catch (err) {
    console.error("[api/auth/register]", err);
    return NextResponse.json({ error: "Gagal mendaftarkan akun." }, { status: 500 });
  }
}
