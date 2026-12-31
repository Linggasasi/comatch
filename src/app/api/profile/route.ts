import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AuthError, requireSession } from "@/lib/auth";

const portfolioLinkSchema = z.object({
  type: z.enum(["github", "figma", "behance", "dribbble", "proposal", "pitch_deck", "other"]),
  url: z.string().url("URL portofolio harus valid (http/https)."),
  label: z.string().min(1, "Label wajib diisi."),
});

const updateSchema = z.object({
  fullName: z.string().min(2).optional(),
  major: z.string().optional(),
  university: z.string().optional(),
  role3h: z.enum(["HACKER", "HIPSTER", "HUSTLER"]),
  headline: z.string().max(160).optional(),
  bio: z.string().max(1000).optional(),
  cvUrl: z.string().url().or(z.literal("")).optional(),
  linkedinUrl: z.string().url().or(z.literal("")).optional(),
  interests: z.array(z.string()).default([]),
  portfolioLinks: z.array(portfolioLinkSchema).default([]),
  isAvailable: z.boolean().default(true),
});

export async function GET() {
  try {
    const session = await requireSession();
    const user = await prisma.user.findUnique({
      where: { id: session.sub },
      include: { studentProfile: true, mentor: true },
    });
    return NextResponse.json({ user });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat profil." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data profil tidak valid." },
        { status: 400 },
      );
    }

    const d = parsed.data;
    if (d.fullName || d.major !== undefined || d.university !== undefined) {
      await prisma.user.update({
        where: { id: session.sub },
        data: {
          ...(d.fullName ? { fullName: d.fullName.trim() } : {}),
          ...(d.major !== undefined ? { major: d.major.trim() || null } : {}),
          ...(d.university !== undefined ? { university: d.university.trim() || null } : {}),
        },
      });
    }

    const profile = await prisma.studentProfile.upsert({
      where: { userId: session.sub },
      create: {
        userId: session.sub,
        role3h: d.role3h,
        headline: d.headline || null,
        bio: d.bio || null,
        cvUrl: d.cvUrl || null,
        linkedinUrl: d.linkedinUrl || null,
        interests: d.interests,
        portfolioLinks: d.portfolioLinks as unknown as Prisma.InputJsonValue,
        isAvailable: d.isAvailable,
      },
      update: {
        role3h: d.role3h,
        headline: d.headline || null,
        bio: d.bio || null,
        cvUrl: d.cvUrl || null,
        linkedinUrl: d.linkedinUrl || null,
        interests: d.interests,
        portfolioLinks: d.portfolioLinks as unknown as Prisma.InputJsonValue,
        isAvailable: d.isAvailable,
      },
    });

    return NextResponse.json({ profile });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[api/profile PUT]", err);
    return NextResponse.json({ error: "Gagal menyimpan profil." }, { status: 500 });
  }
}
