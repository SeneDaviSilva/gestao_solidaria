"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, CheckCircle2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { LogoutButton } from "@/components/LogoutButton";
import { createOrganizationAction } from "@/services/onboarding";

function formatCnpj(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 14);
  return digits
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

export function OnboardingForm({ userEmail }: { userEmail: string }) {
  const router = useRouter();
  const [orgName, setOrgName] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [city, setCity] = useState("");
  const [isPending, startTransition] = useTransition();
  const [isCheckingInvite, setIsCheckingInvite] = useState(false);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!orgName.trim()) {
      toast.error("Informe o nome da instituição.");
      return;
    }

    startTransition(async () => {
      const result = await createOrganizationAction({
        orgName,
        cnpj,
        city,
      });

      if (!result.ok) {
        toast.error(result.error ?? "Erro ao cadastrar instituição.");
        return;
      }

      toast.success("Instituição cadastrada com sucesso!");
      router.replace("/");
      router.refresh();
    });
  }

  function handleCheckInvite() {
    setIsCheckingInvite(true);
    router.refresh();
    router.replace("/");
    setTimeout(() => {
      setIsCheckingInvite(false);
    }, 800);
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-10">
      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              Bem-vindo ao Gestão Solidária
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Configure sua instituição para começar a registrar assistidos e atendimentos.
            </p>
          </div>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-200"
              htmlFor="orgName"
            >
              Nome da Instituição / ONG *
            </label>
            <input
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
              disabled={isPending}
              id="orgName"
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="Ex.: Instituto Mãos Solidárias"
              required
              type="text"
              value={orgName}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                htmlFor="cnpj"
              >
                CNPJ (opcional)
              </label>
              <input
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
                disabled={isPending}
                id="cnpj"
                onChange={(e) => setCnpj(formatCnpj(e.target.value))}
                placeholder="00.000.000/0000-00"
                type="text"
                value={cnpj}
              />
            </div>

            <div>
              <label
                className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                htmlFor="city"
              >
                Cidade / UF (opcional)
              </label>
              <input
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
                disabled={isPending}
                id="city"
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ex.: São Paulo - SP"
                type="text"
                value={city}
              />
            </div>
          </div>

          <button
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            disabled={isPending}
            type="submit"
          >
            <CheckCircle2 className="h-4 w-4" />
            {isPending ? "Cadastrando instituição..." : "Criar minha instituição"}
          </button>
        </form>

        <div className="mt-6 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
          <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
            Já faz parte de uma ONG cadastrada?
          </p>
          <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            Peça ao administrador da sua instituição para adicionar o e-mail{" "}
            <strong className="font-medium text-zinc-900 dark:text-zinc-100">
              {userEmail}
            </strong>{" "}
            em <em>Configurações → Equipe e Permissões</em>. Assim que ele salvar,
            clique abaixo:
          </p>
          <button
            className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            disabled={isCheckingInvite || isPending}
            onClick={handleCheckInvite}
            type="button"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isCheckingInvite ? "animate-spin" : ""}`}
            />
            Verificar convite novamente
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
            Conectado como {userEmail}
          </span>
          <div className="w-32">
            <LogoutButton />
          </div>
        </div>
      </div>
    </div>
  );
}