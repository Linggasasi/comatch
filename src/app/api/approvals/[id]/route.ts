import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSession } from "@/lib/auth";
import { decideApproval } from "@/lib/ai/approvals";

const schema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().max(400).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Keputusan tidak valid." }, { status: 400 });
    }

    const result = await decideApproval({
      approvalId: id,
      decision: parsed.data.decision,
      decidedByUserId: session.sub,
      note: parsed.data.note,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const message = err instanceof Error ? err.message : "Gagal memproses persetujuan.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
