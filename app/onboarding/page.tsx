import { Suspense } from "react";
import { redirect } from "next/navigation";
import { OnboardingForm } from "@/components/onboardingForm";
import { createClient } from "@/utils/supabase/server";

async function OnboardingContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  await supabase.rpc("link_current_user_membership");

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (membership?.organization_id) {
    redirect("/");
  }

  return <OnboardingForm userEmail={user.email ?? ""} />;
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-10">
          <div className="h-96 animate-pulse rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}