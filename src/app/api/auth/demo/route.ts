import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { DEMO_ACCOUNTS } from "@/lib/constants";

const schema = z.object({
  role: z.enum(["STUDENT", "MENTOR"]),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Peran demo tidak valid." }, { status: 400 });
    }

    const email = DEMO_ACCOUNTS[parsed.data.role].email;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json(
        { error: "Akun demo belum tersedia di database. Jalankan `npm run db:seed` terlebih dahulu." },
        { status: 404 },
      );
    }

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
      redirectTo: user.roleType === "MENTOR" ? "/mentor" : "/dashboard",
    });
  } catch (err) {
    console.error("[api/auth/demo]", err);
    return NextResponse.json({ error: "Gagal masuk ke akun demo." }, { status: 500 });
  }
}
