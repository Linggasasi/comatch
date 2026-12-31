import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      major: user.major,
      university: user.university,
      avatarUrl: user.avatarUrl,
      roleType: user.roleType,
      isDemo: user.isDemo,
      studentProfile: user.studentProfile,
      mentor: user.mentor,
    },
  });
}
