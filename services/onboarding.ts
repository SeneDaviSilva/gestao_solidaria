"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";

export type CreateOrganizationInput = {
  orgName: string;
  cnpj?: string;
  city?: string;
};

export async function createOrganizationAction(
  input: CreateOrganizationInput,
): Promise<{ ok: boolean; error?: string }> {
  const orgName = input.orgName.trim();
  const cnpj = (input.cnpj ?? "").trim();
  const city = (input.city ?? "").trim();

  if (!orgName) {
    return { ok: false, error: "Informe o nome da instituição." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Sessão expirada. Faça login novamente." };
  }

  const { error } = await supabase.rpc("create_organization_with_admin", {
    p_org_name: orgName,
    p_cnpj: cnpj,
    p_city: city,
  });

  if (error) {
    return {
      ok: false,
      error: error.message || "Não foi possível cadastrar a instituição.",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}