import {
  getOrganizationContext,
  type OrgRole,
} from "@/utils/supabase/organization";

export async function getCurrentUserOrgRole(): Promise<OrgRole | null> {
  const context = await getOrganizationContext();
  return context?.role ?? null;
}

export async function canCurrentUserManageAttendances(): Promise<boolean> {
  const context = await getOrganizationContext();
  if (!context) {
    return false;
  }

  return context.role === "admin" || context.role === "operator";
}

export async function canCurrentUserManageOrganization(): Promise<boolean> {
  const context = await getOrganizationContext();
  if (!context) {
    return false;
  }

  return context.role === "admin";
}