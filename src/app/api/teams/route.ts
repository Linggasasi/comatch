import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireSession } from "@/lib/auth";

export async function GET() {
  try {
    const session = await requireSession();
    const teams = await prisma.team.findMany({
      where:
        session.role === "MENTOR"
          ? undefined
          : {
              OR: [
                { leaderId: session.sub },
                { members: { some: { userId: session.sub } } },
              ],
            },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
                major: true,
                university: true,
                avatarUrl: true,
              },
            },
          },
        },
        _count: { select: { milestones: true, sessions: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ teams });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat daftar tim." }, { status: 500 });
  }
}
