import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSession } from "@/lib/auth";
import { decideMentorSession } from "@/lib/ai/approvals";

const schema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  mentorNote: z.string().max(500).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession(["MENTOR", "ADMIN"]);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Keputusan tidak valid." }, { status: 400 });
    }

    const result = await decideMentorSession({
      sessionId: id,
      decision: parsed.data.decision,
      mentorUserId: session.sub,
      mentorNote: parsed.data.mentorNote,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const message = err instanceof Error ? err.message : "Gagal memproses keputusan mentor.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
