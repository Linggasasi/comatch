import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import type { RoleType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from "@/lib/constants";

export interface SessionPayload {
  sub: string; // user id
  role: RoleType;
  name: string;
  email: string;
}

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET belum dikonfigurasi (min. 16 karakter).");
    }
    // Dev-only fallback agar `npm run dev` langsung jalan tanpa konfigurasi.
    return new TextEncoder().encode("comatch-dev-only-insecure-secret-change-me");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ role: payload.role, name: payload.name, email: payload.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecret());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret(), { algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.role !== "string") return null;
    return {
      sub: payload.sub,
      role: payload.role as RoleType,
      name: typeof payload.name === "string" ? payload.name : "",
      email: typeof payload.email === "string" ? payload.email : "",
    };
  } catch {
    return null;
  }
}

/** Set cookie sesi (dipanggil dari Route Handler / Server Action). */
export async function createSession(payload: SessionPayload): Promise<void> {
  const token = await signSession(payload);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

/** Ambil user lengkap dari sesi aktif (null jika belum login / user terhapus). */
export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;
  try {
    return await prisma.user.findUnique({
      where: { id: session.sub },
      include: { studentProfile: true, mentor: true },
    });
  } catch (err) {
    console.error("[auth] getCurrentUser gagal:", err);
    return null;
  }
}

export class AuthError extends Error {
  constructor(
    message: string,
    public status: 401 | 403 = 401,
  ) {
    super(message);
  }
}

/** Untuk Route Handler: lempar AuthError jika tidak login / role tidak sesuai. */
export async function requireSession(roles?: RoleType[]): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw new AuthError("Silakan login terlebih dahulu.", 401);
  if (roles && !roles.includes(session.role)) {
    throw new AuthError("Akses ditolak untuk peran Anda.", 403);
  }
  return session;
}
