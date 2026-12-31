import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSession } from "@/lib/auth";
import { toolValidatePortfolio } from "@/lib/ai/tools";
import type { PortfolioLinkItem } from "@/lib/ai/types";

const schema = z.object({
  role3h: z.enum(["HACKER", "HIPSTER", "HUSTLER"]),
  portfolioLinks: z
    .array(
      z.object({
        type: z.enum(["github", "figma", "behance", "dribbble", "proposal", "pitch_deck", "other"]),
        url: z.string().url(),
        label: z.string().min(1),
      }),
    )
    .min(1, "Tambahkan minimal 1 tautan portofolio untuk divalidasi AI."),
});

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data portofolio tidak valid." },
        { status: 400 },
      );
    }

    const result = await toolValidatePortfolio({
      userId: session.sub,
      role3H: parsed.data.role3h,
      portfolioLinks: parsed.data.portfolioLinks as PortfolioLinkItem[],
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[api/profile/validate]", err);
    return NextResponse.json({ error: "Gagal memvalidasi portofolio." }, { status: 500 });
  }
}
