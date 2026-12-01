"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { useTheme } from "next-themes";
import {
  Check,
  Monitor,
  Moon,
  Pencil,
  Plus,
  Shield,
  Sun,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { FullBackupButton } from "@/components/FullBackupButton";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  addOrganizationMember,
  getOrganizationMembers,
  removeOrganizationMember,
  updateOrganizationMemberRole,
  type OrganizationMember,
  type OrgRole,
} from "@/services/members";
import { updateOrganizationSettings } from "@/services/settings";
import {
  createSupportType,
  deleteSupportType,
  updateSupportType,
} from "@/services/supportTypes";
import { createClient } from "@/utils/supabase/client";
import { sortSupportTypes } from "@/utils/supportTypes";

type SupportTypeOption = {
  id: string;
  name: string;
};

const roleLabels: Record<OrgRole, string> = {
  admin: "Administrador",
  operator: "Operador",
  viewer: "Visualizador",
};

const roleBadgeStyles: Record<OrgRole, string> = {
  admin:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  operator:
    "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
  viewer:
    "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};

const compactTablesEvent = "compact-tables-preference-change";

function getCompactTablesPreference() {
  return (
    typeof window !== "undefined" &&
    window.localStorage.getItem("gestao-solidaria-compact") === "true"
  );
}

function subscribeToCompactTablesPreference(onChange: () => void) {
  window.addEventListener(compactTablesEvent, onChange);
  return () => window.removeEventListener(compactTablesEvent, onChange);
}

function getServerCompactTablesPreference() {
  return false;
}

function formatCnpj(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 14);
  return digits
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

const themeChoices = [
  { value: "light", label: "Claro", Icon: Sun },
  { value: "dark", label: "Escuro", Icon: Moon },
  { value: "system", label: "Sistema", Icon: Monitor },
] as const;

const supportContacts = [
  { label: "E-mail", value: "davisenepj888@gmail.com" },
  { label: "WhatsApp", value: "11 94102-8828" },
];

export function SettingsClient({
  initialSupportTypes,
  initialOrgSettings,
  initialMembers = [],
  currentUserRole = "viewer",
  currentUserEmail = "",
}: {
  initialSupportTypes: SupportTypeOption[];
  initialOrgSettings: {
    org_name: string;
    cnpj: string;
    city: string;
  };
  initialMembers?: OrganizationMember[];
  currentUserRole?: OrgRole;
  currentUserEmail?: string;
}) {
  const isAdmin = currentUserRole === "admin";
  const canManageSupportTypes =
    currentUserRole === "admin" || currentUserRole === "operator";
  const { theme, setTheme } = useTheme();
  const [supabase] = useState(() => createClient());
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [currentEmail, setCurrentEmail] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingField, setSavingField] = useState<
    "name" | "email" | "password" | null
  >(null);
  const [orgName, setOrgName] = useState(initialOrgSettings.org_name);
  const [orgCnpj, setOrgCnpj] = useState(
    formatCnpj(initialOrgSettings.cnpj),
  );
  const [orgCity, setOrgCity] = useState(initialOrgSettings.city);
  const [organizationSaving, setOrganizationSaving] = useState(false);

  const [members, setMembers] = useState<OrganizationMember[]>(initialMembers);
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<OrgRole>("operator");
  const [savingMemberId, setSavingMemberId] = useState<string | null>(null);

  const [supportTypes, setSupportTypes] =
    useState<SupportTypeOption[]>(initialSupportTypes);
  const [newSupportType, setNewSupportType] = useState("");
  const [editingSupportId, setEditingSupportId] = useState<string | null>(null);
  const [editingSupportName, setEditingSupportName] = useState("");
  const [savingSupportId, setSavingSupportId] = useState<string | null>(null);
  const compactTables = useSyncExternalStore(
    subscribeToCompactTablesPreference,
    getCompactTablesPreference,
    getServerCompactTablesPreference,
  );

  useEffect(() => {
    let active = true;

    async function loadAccount() {
      try {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        if (error) {
          throw error;
        }
        if (!user) {
          setAccountError("Não foi possível encontrar uma sessão ativa.");
          return;
        }

        setFullName(
          typeof user.user_metadata?.full_name === "string"
            ? user.user_metadata.full_name
            : "",
        );
        setCurrentEmail(user.email ?? "");
        setNewEmail(user.email ?? "");
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Não foi possível carregar os dados da conta.";
        setAccountError(message);
      } finally {
        if (active) {
          setAccountLoading(false);
        }
      }
    }

    void loadAccount();
    return () => {
      active = false;
    };
  }, [supabase]);

  function setCompactTablesPreference(enabled: boolean) {
    window.localStorage.setItem("gestao-solidaria-compact", String(enabled));
    document.documentElement.classList.toggle("compact-tables", enabled);
    window.dispatchEvent(new Event(compactTablesEvent));
  }

  async function saveOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isAdmin) {
      toast.error("Apenas administradores podem alterar os dados da ONG.");
      return;
    }

    setOrganizationSaving(true);
    try {
      const result = await updateOrganizationSettings({
        org_name: orgName,
        cnpj: orgCnpj,
        city: orgCity,
      });
      if (!result.success) {
        toast.error("Não foi possível salvar a identidade da ONG.", {
          description: result.error,
        });
        return;
      }
      toast.success("Identidade da ONG salva com sucesso.");
    } catch (error) {
      toast.error("Não foi possível salvar a identidade da ONG.", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
      });
    } finally {
      setOrganizationSaving(false);
    }
  }

  async function handleAddMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isAdmin) return;

    const email = newMemberEmail.trim().toLowerCase();
    if (!email) {
      toast.error("Informe o e-mail do membro da equipe.");
      return;
    }

    setSavingMemberId("new");
    try {
      const result = await addOrganizationMember(email, newMemberRole);
      if (!result.success) {
        toast.error("Não foi possível adicionar o membro.", {
          description: result.error,
        });
        return;
      }

      const updatedList = await getOrganizationMembers();
      setMembers(updatedList);
      setNewMemberEmail("");
      setNewMemberRole("operator");
      toast.success("Membro adicionado à instituição.");
    } catch (error) {
      toast.error("Não foi possível adicionar o membro.", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
      });
    } finally {
      setSavingMemberId(null);
    }
  }

  async function handleChangeMemberRole(memberId: string, role: OrgRole) {
    if (!isAdmin) return;

    setSavingMemberId(memberId);
    try {
      const result = await updateOrganizationMemberRole(memberId, role);
      if (!result.success) {
        toast.error("Não foi possível alterar o papel.", {
          description: result.error,
        });
        return;
      }

      setMembers((current) =>
        current.map((member) =>
          member.id === memberId ? { ...member, role } : member,
        ),
      );
      toast.success("Permissão atualizada.");
    } catch (error) {
      toast.error("Não foi possível alterar o papel.", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
      });
    } finally {
      setSavingMemberId(null);
    }
  }

  async function handleRemoveMember(member: OrganizationMember) {
    if (!isAdmin) return;
    if (
      !window.confirm(
        `Remover o acesso de "${member.email}" desta instituição?`,
      )
    ) {
      return;
    }

    setSavingMemberId(member.id);
    try {
      const result = await removeOrganizationMember(member.id);
      if (!result.success) {
        toast.error("Não foi possível remover o membro.", {
          description: result.error,
        });
        return;
      }

      setMembers((current) =>
        current.filter((item) => item.id !== member.id),
      );
      toast.success("Membro removido da instituição.");
    } catch (error) {
      toast.error("Não foi possível remover o membro.", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
      });
    } finally {
      setSavingMemberId(null);
    }
  }

  async function addSupportType(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManageSupportTypes) return;

    const name = newSupportType.trim();
    if (!name) {
      toast.error("Informe o nome do tipo de apoio.");
      return;
    }

    setSavingSupportId("new");
    try {
      const result = await createSupportType(name);
      if (!result.success || !result.data) {
        toast.error("Não foi possível adicionar o tipo de apoio.", {
          description: result.error,
        });
        return;
      }

      const createdType = result.data;
      setSupportTypes((current) =>
        sortSupportTypes([...current, createdType]),
      );
      setNewSupportType("");
      toast.success("Tipo de apoio adicionado.");
    } catch (error) {
      toast.error("Não foi possível adicionar o tipo de apoio.", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
      });
    } finally {
      setSavingSupportId(null);
    }
  }

  async function saveSupportType(id: string) {
    if (!canManageSupportTypes) return;

    setSavingSupportId(id);
    try {
      const result = await updateSupportType(id, editingSupportName);
      if (!result.success) {
        toast.error("Não foi possível atualizar o tipo de apoio.", {
          description: result.error,
        });
        return;
      }

      setSupportTypes((current) =>
        sortSupportTypes(
          current.map((type) =>
            type.id === id ? { ...type, name: editingSupportName.trim() } : type,
          ),
        ),
      );
      setEditingSupportId(null);
      setEditingSupportName("");
      toast.success("Tipo de apoio atualizado.");
    } catch (error) {
      toast.error("Não foi possível atualizar o tipo de apoio.", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
      });
    } finally {
      setSavingSupportId(null);
    }
  }

  async function removeSupportType(type: SupportTypeOption) {
    if (!canManageSupportTypes) return;
    if (!window.confirm(`Excluir o tipo de apoio "${type.name}"?`)) {
      return;
    }

    setSavingSupportId(type.id);
    try {
      const result = await deleteSupportType(type.id);
      if (!result.success) {
        toast.error("Não foi possível excluir o tipo de apoio.", {
          description: result.error,
        });
        return;
      }

      setSupportTypes((current) => current.filter((item) => item.id !== type.id));
      toast.success("Tipo de apoio excluído.");
    } catch (error) {
      toast.error("Não foi possível excluir o tipo de apoio.", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
      });
    } finally {
      setSavingSupportId(null);
    }
  }

  async function saveFullName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = fullName.trim();
    if (!trimmedName) {
      toast.error("Informe seu nome completo.");
      return;
    }

    setSavingField("name");
    try {
      const { error } = await supabase.auth.updateUser({
        data: { full_name: trimmedName },
      });
      if (error) {
        toast.error("Não foi possível atualizar o nome.", {
          description: error.message,
        });
        return;
      }

      setFullName(trimmedName);
      toast.success("Nome atualizado com sucesso.");
    } catch (error) {
      toast.error("Não foi possível atualizar o nome.", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
      });
    } finally {
      setSavingField(null);
    }
  }

  async function saveEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedEmail = newEmail.trim();
    if (!trimmedEmail) {
      toast.error("Informe o novo e-mail.");
      return;
    }

    setSavingField("email");
    try {
      const { error } = await supabase.auth.updateUser({
        email: trimmedEmail,
      });
      if (error) {
        toast.error("Não foi possível solicitar a alteração do e-mail.", {
          description: error.message,
        });
        return;
      }

      toast.success("Solicitação de alteração de e-mail enviada.", {
        description:
          "Verifique sua caixa de entrada e confirme o novo endereço, se solicitado.",
      });
    } catch (error) {
      toast.error("Não foi possível solicitar a alteração do e-mail.", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
      });
    } finally {
      setSavingField(null);
    }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword.length < 6) {
      toast.error("A nova senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("A confirmação da senha não corresponde.");
      return;
    }

    setSavingField("password");
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        toast.error("Não foi possível atualizar a senha.", {
          description: error.message,
        });
        return;
      }

      setNewPassword("");
      setConfirmPassword("");
      toast.success("Senha atualizada com sucesso.");
    } catch (error) {
      toast.error("Não foi possível atualizar a senha.", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
      });
    } finally {
      setSavingField(null);
    }
  }

  async function copyContact(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copiado.`);
    } catch (error) {
      toast.error("Não foi possível copiar o contato.", {
        description:
          error instanceof Error ? error.message : "Verifique a permissão do navegador.",
      });
    }
  }

  const adminCount = members.filter((member) => member.role === "admin").length;
  const normalizedCurrentEmail = (currentUserEmail || currentEmail)
    .trim()
    .toLowerCase();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Configurações</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Gerencie a aparência, a instituição, a equipe e encontre ajuda para usar o sistema.
        </p>
      </div>

      <Card className="border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <CardHeader>
          <CardTitle>Aparência</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-3">
            {themeChoices.map(({ value, label, Icon }) => {
              const selected = theme === value;
              return (
                <Button
                  aria-pressed={selected}
                  className={`h-auto min-h-20 flex-col gap-2 whitespace-normal ${
                    selected
                      ? "border-zinc-900 bg-zinc-900 text-white hover:bg-zinc-800 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
                      : "border-zinc-200 dark:border-zinc-700"
                  }`}
                  key={value}
                  onClick={() => setTheme(value)}
                  type="button"
                  variant={selected ? "default" : "outline"}
                >
                  <Icon className="h-5 w-5" />
                  {label}
                </Button>
              );
            })}
          </div>
          <div className="mt-6 flex items-center justify-between gap-4 border-t border-zinc-200 pt-5 dark:border-zinc-800">
            <div>
              <Label className="font-medium" htmlFor="compact-tables">
                Modo Compacto nas Tabelas
              </Label>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                Reduz o espaçamento e o tamanho do texto para exibir mais linhas.
              </p>
            </div>
            <input
              aria-label="Ativar modo compacto nas tabelas"
              checked={compactTables}
              className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
              id="compact-tables"
              onChange={(event) =>
                setCompactTablesPreference(event.target.checked)
              }
              type="checkbox"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <CardHeader>
          <CardTitle>Identidade da ONG nos Relatórios</CardTitle>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Esses dados aparecem no cabeçalho das planilhas exportadas.
          </p>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={saveOrganization}>
            <div className="space-y-2">
              <Label htmlFor="organization-name">Nome da Instituição</Label>
              <Input
                className="border-zinc-200 dark:border-zinc-700"
                disabled={!isAdmin || organizationSaving}
                id="organization-name"
                onChange={(event) => setOrgName(event.target.value)}
                placeholder="Ex: Associação Comunitária"
                value={orgName}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="organization-cnpj">CNPJ</Label>
                <Input
                  className="border-zinc-200 dark:border-zinc-700"
                  disabled={!isAdmin || organizationSaving}
                  id="organization-cnpj"
                  inputMode="numeric"
                  maxLength={18}
                  onChange={(event) => setOrgCnpj(formatCnpj(event.target.value))}
                  placeholder="00.000.000/0000-00"
                  value={orgCnpj}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="organization-city">Cidade / UF</Label>
                <Input
                  className="border-zinc-200 dark:border-zinc-700"
                  disabled={!isAdmin || organizationSaving}
                  id="organization-city"
                  onChange={(event) => setOrgCity(event.target.value)}
                  placeholder="Ex: São Paulo - SP"
                  value={orgCity}
                />
              </div>
            </div>
            {isAdmin ? (
              <Button disabled={organizationSaving} type="submit">
                {organizationSaving ? "Salvando..." : "Salvar identidade"}
              </Button>
            ) : (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Apenas administradores da instituição podem editar estes dados.
              </p>
            )}
          </form>
        </CardContent>
      </Card>

      <Card className="border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              Equipe e Permissões
            </CardTitle>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${roleBadgeStyles[currentUserRole]}`}
            >
              Seu papel: {roleLabels[currentUserRole]}
            </span>
          </div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Controle quem tem acesso aos dados desta ONG e o nível de permissão de cada pessoa.
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50/70 p-3 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/50 dark:text-zinc-400 sm:grid-cols-3">
            <div>
              <strong className="text-zinc-900 dark:text-zinc-200">
                Administrador:
              </strong>{" "}
              acesso total às configurações, equipe e atendimentos.
            </div>
            <div>
              <strong className="text-zinc-900 dark:text-zinc-200">
                Operador:
              </strong>{" "}
              cadastra, edita e importa assistidos e atendimentos.
            </div>
            <div>
              <strong className="text-zinc-900 dark:text-zinc-200">
                Visualizador:
              </strong>{" "}
              consulta relatórios e listas em modo leitura.
            </div>
          </div>

          {isAdmin && (
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={handleAddMember}
            >
              <Input
                aria-label="E-mail do novo membro"
                className="flex-1 border-zinc-200 dark:border-zinc-700"
                disabled={savingMemberId !== null}
                onChange={(event) => setNewMemberEmail(event.target.value)}
                placeholder="email@exemplo.com"
                type="email"
                value={newMemberEmail}
              />
              <select
                aria-label="Papel do novo membro"
                className="h-9 rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                disabled={savingMemberId !== null}
                onChange={(event) =>
                  setNewMemberRole(event.target.value as OrgRole)
                }
                value={newMemberRole}
              >
                <option value="operator">Operador</option>
                <option value="viewer">Visualizador</option>
                <option value="admin">Administrador</option>
              </select>
              <Button
                disabled={savingMemberId !== null || !newMemberEmail.trim()}
                type="submit"
              >
                <UserPlus className="mr-2 h-4 w-4" />
                Adicionar
              </Button>
            </form>
          )}

          {members.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Nenhum membro vinculado encontrado.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {members.map((member) => {
                const isSelf =
                  member.email.trim().toLowerCase() === normalizedCurrentEmail;
                const isLastAdmin =
                  member.role === "admin" && adminCount <= 1;

                return (
                  <li
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                    key={member.id}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium">
                          {member.email}
                        </span>
                        {isSelf && (
                          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                            Você
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {member.user_id
                          ? "Conta ativa"
                          : "Aguardando primeiro login com este e-mail"}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {isAdmin ? (
                        <>
                          <select
                            aria-label={`Permissão de ${member.email}`}
                            className="h-8 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-900 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                            disabled={
                              savingMemberId === member.id || isLastAdmin
                            }
                            onChange={(event) =>
                              void handleChangeMemberRole(
                                member.id,
                                event.target.value as OrgRole,
                              )
                            }
                            title={
                              isLastAdmin
                                ? "A instituição precisa ter pelo menos um administrador."
                                : undefined
                            }
                            value={member.role}
                          >
                            <option value="admin">Administrador</option>
                            <option value="operator">Operador</option>
                            <option value="viewer">Visualizador</option>
                          </select>

                          <Button
                            aria-label={`Remover ${member.email}`}
                            className="hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                            disabled={
                              savingMemberId === member.id ||
                              isSelf ||
                              isLastAdmin
                            }
                            onClick={() => void handleRemoveMember(member)}
                            size="icon"
                            title={
                              isSelf
                                ? "Você não pode remover seu próprio acesso."
                                : isLastAdmin
                                  ? "Não é possível remover o único administrador."
                                  : "Remover membro"
                            }
                            type="button"
                            variant="ghost"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${roleBadgeStyles[member.role]}`}
                        >
                          {roleLabels[member.role]}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <CardHeader>
          <CardTitle>Gerenciar Tipos de Apoio</CardTitle>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {canManageSupportTypes
              ? "Adicione, renomeie ou remova opções usadas nos cadastros."
              : "Opções cadastradas pela instituição para classificação dos atendimentos."}
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {canManageSupportTypes && (
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={addSupportType}
            >
              <Input
                aria-label="Novo tipo de apoio"
                className="border-zinc-200 dark:border-zinc-700"
                disabled={savingSupportId !== null}
                onChange={(event) => setNewSupportType(event.target.value)}
                placeholder="Nome do novo tipo"
                value={newSupportType}
              />
              <Button
                disabled={savingSupportId !== null || !newSupportType.trim()}
                type="submit"
              >
                <Plus className="mr-2 h-4 w-4" />
                Adicionar
              </Button>
            </form>
          )}
          {supportTypes.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Nenhum tipo de apoio cadastrado.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {supportTypes.map((type) => {
                const isOther =
                  type.name.trim().toLocaleLowerCase("pt-BR") === "outros";
                const isEditing = editingSupportId === type.id;
                return (
                  <li
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                    key={type.id}
                  >
                    {canManageSupportTypes && isEditing && !isOther ? (
                      <Input
                        aria-label={`Renomear ${type.name}`}
                        autoFocus
                        className="min-w-40 flex-1 border-zinc-200 dark:border-zinc-700"
                        disabled={savingSupportId === type.id}
                        onChange={(event) =>
                          setEditingSupportName(event.target.value)
                        }
                        value={editingSupportName}
                      />
                    ) : (
                      <span className="text-sm font-medium">{type.name}</span>
                    )}
                    <div className="flex items-center gap-1">
                      {isOther ? (
                        <>
                          <span className="rounded-full bg-zinc-100 px-2 py-1 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                            Padrão
                          </span>
                          {canManageSupportTypes && (
                            <>
                              <Button
                                aria-label="Editar tipo padrão"
                                disabled
                                size="icon"
                                title="Este tipo padrão não pode ser editado."
                                type="button"
                                variant="ghost"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                aria-label="Excluir tipo padrão"
                                disabled
                                size="icon"
                                title="Este tipo padrão não pode ser excluído."
                                type="button"
                                variant="ghost"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </>
                      ) : canManageSupportTypes ? (
                        isEditing ? (
                          <>
                            <Button
                              aria-label="Salvar tipo de apoio"
                              disabled={
                                savingSupportId === type.id ||
                                !editingSupportName.trim()
                              }
                              onClick={() => void saveSupportType(type.id)}
                              size="icon"
                              type="button"
                              variant="ghost"
                            >
                              <Check className="h-4 w-4" />
                            </Button>
                            <Button
                              aria-label="Cancelar edição"
                              onClick={() => {
                                setEditingSupportId(null);
                                setEditingSupportName("");
                              }}
                              size="icon"
                              type="button"
                              variant="ghost"
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              aria-label={`Editar ${type.name}`}
                              onClick={() => {
                                setEditingSupportId(type.id);
                                setEditingSupportName(type.name);
                              }}
                              size="icon"
                              type="button"
                              variant="ghost"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              aria-label={`Excluir ${type.name}`}
                              className="hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                              disabled={savingSupportId === type.id}
                              onClick={() => void removeSupportType(type)}
                              size="icon"
                              type="button"
                              variant="ghost"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </>
                        )
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {canManageSupportTypes
              ? "A opção “Outros” não pode ser excluída."
              : "Apenas administradores e operadores podem adicionar, editar ou excluir tipos de apoio."}
          </p>
        </CardContent>
      </Card>

      <Card className="border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <CardHeader>
          <CardTitle>Backup Completo dos Dados</CardTitle>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Baixe todos os assistidos e atendimentos em uma planilha com duas abas.
          </p>
        </CardHeader>
        <CardContent>
          <FullBackupButton />
        </CardContent>
      </Card>

      <Card className="border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <CardHeader>
          <CardTitle>Dados da Conta</CardTitle>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {accountLoading
              ? "Carregando os dados da conta..."
              : currentEmail
                ? `E-mail atual: ${currentEmail}`
                : "Atualize seus dados de acesso."}
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {accountError && (
            <p className="text-sm text-red-600" role="alert">
              {accountError}
            </p>
          )}

          <form className="space-y-3" onSubmit={saveFullName}>
            <div className="space-y-2">
              <Label htmlFor="full-name">Nome completo</Label>
              <Input
                autoComplete="name"
                className="border-zinc-200 dark:border-zinc-700"
                disabled={accountLoading || savingField !== null}
                id="full-name"
                onChange={(event) => setFullName(event.target.value)}
                required
                value={fullName}
              />
            </div>
            <Button disabled={accountLoading || savingField !== null} type="submit">
              {savingField === "name" ? "Salvando..." : "Salvar nome"}
            </Button>
          </form>

          <form className="space-y-3 border-t border-zinc-200 pt-5 dark:border-zinc-800" onSubmit={saveEmail}>
            <div className="space-y-2">
              <Label htmlFor="new-email">Novo e-mail</Label>
              <Input
                autoComplete="email"
                className="border-zinc-200 dark:border-zinc-700"
                disabled={accountLoading || savingField !== null}
                id="new-email"
                onChange={(event) => setNewEmail(event.target.value)}
                required
                type="email"
                value={newEmail}
              />
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              A alteração pode exigir confirmação do novo endereço por e-mail.
            </p>
            <Button disabled={accountLoading || savingField !== null} type="submit">
              {savingField === "email" ? "Enviando..." : "Atualizar e-mail"}
            </Button>
          </form>

          <form className="space-y-3 border-t border-zinc-200 pt-5 dark:border-zinc-800" onSubmit={savePassword}>
            <div className="space-y-2">
              <Label htmlFor="new-password">Nova senha</Label>
              <Input
                autoComplete="new-password"
                className="border-zinc-200 dark:border-zinc-700"
                disabled={accountLoading || savingField !== null}
                id="new-password"
                minLength={6}
                onChange={(event) => setNewPassword(event.target.value)}
                required
                type="password"
                value={newPassword}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirmar nova senha</Label>
              <Input
                autoComplete="new-password"
                className="border-zinc-200 dark:border-zinc-700"
                disabled={accountLoading || savingField !== null}
                id="confirm-password"
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                type="password"
                value={confirmPassword}
              />
            </div>
            <Button disabled={accountLoading || savingField !== null} type="submit">
              {savingField === "password" ? "Salvando..." : "Atualizar senha"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <CardHeader>
          <CardTitle>Ajuda e Suporte</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-md border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/30">
            <h3 className="font-semibold text-amber-950 dark:text-amber-100">
              Regra de Ouro
            </h3>
            <p className="mt-2 text-sm text-amber-900 dark:text-amber-100">
              Cada assistido deve ser cadastrado apenas UMA vez na aba
              &quot;Assistidos&quot;. Todas as entregas futuras, inclusive de
              meses depois, devem ser lançadas diretamente na aba
              &quot;Atendimentos&quot;, selecionando o nome da pessoa já
              cadastrada.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-semibold">
1. Assistidos (Ficha Cadastral)
            </h3>
            <ul className="list-disc space-y-2 pl-5 text-sm text-zinc-600 dark:text-zinc-400">
              <li>
                Em <strong>Novo Cadastro</strong>, informe o Nome, o WhatsApp
                com 11 dígitos numéricos e a Categoria.
              </li>
              <li>
                Use <strong>Importar em Massa</strong> com o formato
                <code className="mx-1 rounded bg-zinc-100 px-1.5 py-0.5 dark:bg-zinc-800">
                  Nome | WhatsApp | Categoria
                </code>
                .
              </li>
              <li>
                Atenção: excluir um assistido também apaga os atendimentos
                vinculados a ele.
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-semibold">
2. Atendimentos (Histórico de Entregas)
            </h3>
            <ul className="list-disc space-y-2 pl-5 text-sm text-zinc-600 dark:text-zinc-400">
              <li>
                Selecione um assistido já cadastrado para registrar a entrega e,
                se desejar, informe o <strong>Valor Doado / Estimado</strong>{" "}
                (opcional).
              </li>
              <li>
                Crie categorias rapidamente com o botão{" "}
                <strong>+ Novo tipo</strong>. O tipo &quot;Outros&quot;
                permanece por último na lista.
              </li>
              <li>
                Use <strong>Importar em Massa</strong> com o formato
                <code className="mx-1 rounded bg-zinc-100 px-1.5 py-0.5 dark:bg-zinc-800">
                  Nome do Assistido | Tipo de Apoio | Observação | Valor
                </code>
                (observação e valor são opcionais).
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-semibold">
3. Consultas, Auditoria e Planilhas
            </h3>
            <ul className="list-disc space-y-2 pl-5 text-sm text-zinc-600 dark:text-zinc-400">
              <li>
                O sistema registra automaticamente quem efetuou cada lançamento.
              </li>
              <li>
                Clique nos cabeçalhos das tabelas para ordenar os registros.
              </li>
              <li>
                Exporte os dados em <code>.xlsx</code>, individualmente ou pelo
                Backup Completo.
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-semibold">
4. Atribuição de Valores nos Atendimentos
            </h3>
            <ul className="list-disc space-y-2 pl-5 text-sm text-zinc-600 dark:text-zinc-400">
              <li>
                Ao registrar ou editar um atendimento, preencha o campo opcional{" "}
                <strong>Valor Doado / Estimado</strong> em Reais (<code>R$</code>)
                para contabilizar recursos financeiros ou o valor estimado dos
                itens entregues.
              </li>
              <li>
                Na importação em massa, inclua o valor como 4ª coluna opcional no
                formato{" "}
                <code className="mx-1 rounded bg-zinc-100 px-1.5 py-0.5 dark:bg-zinc-800">
                  Assistido | Tipo de Apoio | Observação | Valor
                </code>
                .
              </li>
              <li>
                Os valores lançados alimentam automaticamente o indicador{" "}
                <strong>Valor Registrado</strong>, o gráfico{" "}
                <strong>Valores por Tipo de Apoio</strong> no Dashboard e a
                linha de <strong>TOTAL GERAL</strong> nas planilhas{" "}
                <code>.xlsx</code> exportadas.
              </li>
            </ul>
          </div>

          <div className="space-y-4 border-t border-zinc-200 pt-5 dark:border-zinc-800">
            <div>
              <h3 className="font-medium">Contato para Dúvidas / Suporte Técnico</h3>
            </div>
            <div className="space-y-2">
              {supportContacts.map(({ label, value }) => (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-200 p-3 dark:border-zinc-800"
                  key={label}
                >
                  <div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {label}
                    </p>
                    <p className="text-sm font-medium">{value}</p>
                  </div>
                  <Button
                    onClick={() => void copyContact(label, value)}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    Copiar
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}