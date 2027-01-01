import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AppNav } from "@/components/app-nav";
import { OnboardingForm } from "@/components/onboarding-form";
import type { PortfolioLinkItem, ValidatedSkillsPayload } from "@/lib/ai/types";

export default async function OnboardingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const sp = user.studentProfile;
  const portfolioLinks = Array.isArray(sp?.portfolioLinks)
    ? (sp.portfolioLinks as unknown as PortfolioLinkItem[])
    : [];
  const validatedSkills =
    sp?.aiValidatedSkills && typeof sp.aiValidatedSkills === "object"
      ? (sp.aiValidatedSkills as unknown as ValidatedSkillsPayload)
      : null;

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
        <OnboardingForm
          initial={{
            fullName: user.fullName,
            major: user.major ?? "",
            university: user.university ?? "",
            role3h: sp?.role3h ?? "HUSTLER",
            headline: sp?.headline ?? "",
            bio: sp?.bio ?? "",
            cvUrl: sp?.cvUrl ?? "",
            linkedinUrl: sp?.linkedinUrl ?? "",
            interests: sp?.interests ?? [],
            portfolioLinks,
            validationStatus: sp?.validationStatus ?? "UNVALIDATED",
            skillScore: sp?.skillScore ?? 0,
            validatedSkills,
          }}
        />
      </main>
    </div>
  );
}
