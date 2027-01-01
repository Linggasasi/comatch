import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AppNav } from "@/components/app-nav";
import { MilestonesClient } from "@/components/milestones-client";

export default async function MilestonesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");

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
        <MilestonesClient />
      </main>
    </div>
  );
}
