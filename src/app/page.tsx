import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { LandingAuth } from "@/components/landing-auth";

export default async function HomePage() {
  const session = await getSession();
  if (session) {
    redirect(session.role === "MENTOR" ? "/mentor" : "/dashboard");
  }
  return <LandingAuth />;
}
