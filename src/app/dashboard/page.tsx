import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppNav } from "@/components/app-nav";
import { CommandCenter } from "@/components/command-center";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const teamFilter = {
    OR: [{ leaderId: user.id }, { members: { some: { userId: user.id } } }],
  };

  const [sessionsCount, milestones] = await Promise.all([
    prisma.mentorshipSession.count({
      where:
        user.roleType === "MENTOR"
          ? { mentor: { userId: user.id } }
          : {
              OR: [{ requestedById: user.id }, { team: teamFilter }],
            },
    }),
    prisma.competitionMilestone.findMany({
      where: { team: teamFilter },
      select: { status: true },
    }),
  ]);

  const milestonesTotal = milestones.length;
  const milestonesDone = milestones.filter((m) => m.status === "DONE").length;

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
        <CommandCenter
          userName={user.fullName}
          role3h={user.studentProfile?.role3h}
          skillScore={user.studentProfile?.skillScore ?? 0}
          validationStatus={user.studentProfile?.validationStatus ?? "UNVALIDATED"}
          initialStats={{
            sessionsCount,
            milestonesDone,
            milestonesTotal,
          }}
        />
      </main>
    </div>
  );
}
