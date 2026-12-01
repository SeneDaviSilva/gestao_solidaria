import { Suspense } from "react";
import { SettingsClient } from "@/components/SettingsClient";
import { getOrganizationMembers } from "@/services/members";
import { getOrganizationSettings } from "@/services/settings";
import { getSupportTypes } from "@/services/supportTypes";
import { getOrganizationContext } from "@/utils/supabase/organization";

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-8 text-center text-sm text-zinc-500">
          Carregando configurações...
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  const [supportTypes, orgSettings, members, context] = await Promise.all([
    getSupportTypes(),
    getOrganizationSettings(),
    getOrganizationMembers(),
    getOrganizationContext(),
  ]);

  return (
    <SettingsClient
      currentUserEmail={context?.email ?? ""}
      currentUserRole={context?.role ?? "viewer"}
      initialMembers={members}
      initialOrgSettings={orgSettings}
      initialSupportTypes={supportTypes}
    />
  );
}