import { z } from "zod";
import { AuthError, requireSession } from "@/lib/auth";
import { runAgentWorkflow } from "@/lib/ai/agent";

export const maxDuration = 60;

const schema = z.object({
  prompt: z.string().min(5, "Instruksi minimal 5 karakter.").max(1200),
});

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 401;
    return Response.json(
      { error: err instanceof Error ? err.message : "Unauthorized" },
      { status },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Prompt tidak valid." },
      { status: 400 },
    );
  }

  const encoder = new TextEncoder();
  const userId = session.sub;
  const prompt = parsed.data.prompt;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (data: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      try {
        await runAgentWorkflow({
          userId,
          prompt,
          onEvent: (ev) => send(ev),
        });
      } catch (err) {
        console.error("[api/agent/run]", err);
        send({
          type: "run_error",
          message: err instanceof Error ? err.message : "Terjadi kesalahan saat menjalankan agen.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
