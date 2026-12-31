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
    <div className="min-h-screen bg-slate-50">
      <AppNav
        user={{
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          roleType: user.roleType,
          isDemo: user.isDemo,
        }}
      />
      <main>
        <MentorPortalClient mentorName={user.fullName} />
      </main>
    </div>
  );
}
