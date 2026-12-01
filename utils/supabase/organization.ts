import { createClient } from "@/utils/supabase/server";

export type OrgRole = "admin" | "operator" | "viewer";

export type OrganizationContext = {
  organizationId: string;
  role: OrgRole;
  userId: string;
  email: string;
};

function normalizeRole(role: unknown): OrgRole {
  if (role === "admin" || role === "operator" || role === "viewer") {
    return role;
  }
  return "viewer";
}

export async function getOrganizationContext(): Promise<OrganizationContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    return null;
  }

  const normalizedEmail = user.email.trim().toLowerCase();

  const { data: byUserId } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (byUserId?.organization_id) {
    return {
      organizationId: byUserId.organization_id,
      role: normalizeRole(byUserId.role),
      userId: user.id,
      email: normalizedEmail,
    };
  }

  const { data: byEmail } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .ilike("email", normalizedEmail)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!byEmail?.organization_id) {
    return null;
  }

  return {
    organizationId: byEmail.organization_id,
    role: normalizeRole(byEmail.role),
    userId: user.id,
    email: normalizedEmail,
  };
}

export async function requireOrganizationContext(): Promise<OrganizationContext> {
  const context = await getOrganizationContext();
  if (!context) {
    throw new Error("Sua conta ainda não está vinculada a nenhuma organização.");
  }
  return context;
}