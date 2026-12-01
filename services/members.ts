"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import {
  getOrganizationContext,
  type OrgRole,
} from "@/utils/supabase/organization";

export type { OrgRole };

export type OrganizationMember = {
  id: string;
  email: string;
  role: OrgRole;
  user_id: string | null;
  created_at: string;
};

export async function getOrganizationMembers(): Promise<OrganizationMember[]> {
  const context = await getOrganizationContext();
  if (!context) {
    return [];
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organization_members")
    .select("id, email, role, user_id, created_at")
    .eq("organization_id", context.organizationId)
    .order("created_at", { ascending: true });

  if (error) {
    return [];
  }

  return (data ?? []) as OrganizationMember[];
}

export async function addOrganizationMember(
  email: string,
  role: OrgRole,
): Promise<{ success: boolean; error?: string }> {
  const context = await getOrganizationContext();
  if (!context || context.role !== "admin") {
    return {
      success: false,
      error: "Apenas administradores podem adicionar membros à equipe.",
    };
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes("@")) {
    return {
      success: false,
      error: "Informe um endereço de e-mail válido.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("organization_members").insert({
    organization_id: context.organizationId,
    email: normalizedEmail,
    role,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        success: false,
        error: "Este e-mail já está vinculado a uma instituição.",
      };
    }
    return { success: false, error: error.message };
  }

  revalidatePath("/settings");
  return { success: true };
}

export async function updateOrganizationMemberRole(
  memberId: string,
  role: OrgRole,
): Promise<{ success: boolean; error?: string }> {
  const context = await getOrganizationContext();
  if (!context || context.role !== "admin") {
    return {
      success: false,
      error: "Apenas administradores podem alterar papéis da equipe.",
    };
  }

  const trimmedId = memberId.trim();
  if (!trimmedId) {
    return { success: false, error: "Membro inválido." };
  }

  const supabase = await createClient();
  const { data: targetMember, error: lookupError } = await supabase
    .from("organization_members")
    .select("id, email, role")
    .eq("id", trimmedId)
    .eq("organization_id", context.organizationId)
    .maybeSingle();

  if (lookupError || !targetMember) {
    return { success: false, error: "Membro não encontrado." };
  }

  if (targetMember.role === "admin" && role !== "admin") {
    const { count } = await supabase
      .from("organization_members")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", context.organizationId)
      .eq("role", "admin");

    if ((count ?? 0) <= 1) {
      return {
        success: false,
        error: "A instituição precisa ter pelo menos um administrador.",
      };
    }
  }

  const { error } = await supabase
    .from("organization_members")
    .update({ role })
    .eq("id", trimmedId)
    .eq("organization_id", context.organizationId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/settings");
  revalidatePath("/attendances");
  revalidatePath("/");
  return { success: true };
}

export async function removeOrganizationMember(
  memberId: string,
): Promise<{ success: boolean; error?: string }> {
  const context = await getOrganizationContext();
  if (!context || context.role !== "admin") {
    return {
      success: false,
      error: "Apenas administradores podem remover membros da equipe.",
    };
  }

  const trimmedId = memberId.trim();
  if (!trimmedId) {
    return { success: false, error: "Membro inválido." };
  }

  const supabase = await createClient();
  const { data: targetMember, error: lookupError } = await supabase
    .from("organization_members")
    .select("id, email, role")
    .eq("id", trimmedId)
    .eq("organization_id", context.organizationId)
    .maybeSingle();

  if (lookupError || !targetMember) {
    return { success: false, error: "Membro não encontrado." };
  }

  if (targetMember.email.trim().toLowerCase() === context.email) {
    return {
      success: false,
      error: "Você não pode remover a si mesmo da instituição.",
    };
  }

  if (targetMember.role === "admin") {
    const { count } = await supabase
      .from("organization_members")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", context.organizationId)
      .eq("role", "admin");

    if ((count ?? 0) <= 1) {
      return {
        success: false,
        error: "A instituição precisa ter pelo menos um administrador.",
      };
    }
  }

  const { error } = await supabase
    .from("organization_members")
    .delete()
    .eq("id", trimmedId)
    .eq("organization_id", context.organizationId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/settings");
  return { success: true };
}