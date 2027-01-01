import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AppNav } from "@/components/app-nav";
import { MentorPortalClient } from "@/components/mentor-portal-client";

export default async function MentorPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.roleType !== "MENTOR" && user.roleType !== "ADMIN") {
    redirect("/mentoring");
  }

  return (
    <div className="flex min-h-screen flex-col bg-white md:flex-row">
      <AppNav
        user={{
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          roleType: user.roleType,
          isDemo: user.isDemo,
        }}
      />
      <main className="min-w-0 flex-1">
        <MentorPortalClient mentorName={user.fullName} />
      </main>
    </div>
  );
}
