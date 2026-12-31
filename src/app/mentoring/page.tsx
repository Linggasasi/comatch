import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AppNav } from "@/components/app-nav";
import { MentoringClient } from "@/components/mentoring-client";

export default async function MentoringPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");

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
        <MentoringClient />
      </main>
    </div>
  );
}
