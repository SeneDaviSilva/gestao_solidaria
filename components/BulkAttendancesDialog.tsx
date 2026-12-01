"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ListPlus } from "lucide-react";
import { toast } from "sonner";
import { createAttendancesBulk } from "@/services/attendances";
import type { SupportType } from "@/services/supportTypes";
import {
  formatCentsToBRL,
  parseFlexibleAmountToCents,
} from "@/utils/currency";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type BeneficiaryOption = {
  id: string;
  name: string;
  category?: string | null;
};

type ParsedAttendance = {
  lineNumber: number;
  beneficiaryName: string;
  beneficiaryId?: string;
  type: string;
  description: string;
  amountCents: number;
  valid: boolean;
  status: string;
  warning?: string;
};

type DialogTab = "import" | "export";

function normalizeValue(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("pt-BR");
}

export function BulkAttendancesDialog({
  beneficiaries,
  supportTypes,
}: {
  beneficiaries: BeneficiaryOption[];
  supportTypes: SupportType[];
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<DialogTab>("import");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const supportTypesByName = useMemo(
    () =>
      new Map(
        supportTypes.map((supportType) => [
          normalizeValue(supportType.name),
          supportType.name,
        ]),
      ),
    [supportTypes],
  );

  const preview = useMemo<ParsedAttendance[]>(() => {
    const beneficiariesByName = new Map(
      beneficiaries.map((beneficiary) => [
        normalizeValue(beneficiary.name),
        beneficiary,
      ]),
    );
    const fallbackType = supportTypesByName.get("outros");

    return text.split(/\r?\n/).flatMap((rawLine, index) => {
      const line = rawLine.trim();
      if (!line) {
        return [];
      }

      const parts = line.split("|");
      const beneficiaryName = (parts[0] ?? "").trim();
      const requestedType = (parts[1] ?? "").trim();
      const description = (parts[2] ?? "").trim();
      const rawAmount = parts.slice(3).join("|").trim();
      const parsedAmount = parseFlexibleAmountToCents(rawAmount);

      const beneficiary = beneficiariesByName.get(
        normalizeValue(beneficiaryName),
      );
      const matchedType = supportTypesByName.get(
        normalizeValue(requestedType),
      );
      const type = matchedType ?? fallbackType ?? "";
      const hasValidAmount = parsedAmount !== null;
      const valid = Boolean(beneficiary && type && hasValidAmount);

      let warning: string | undefined;
      if (!beneficiary) {
        warning = "Cadastre o assistido primeiro em Assistidos.";
      } else if (!hasValidAmount) {
        warning = "Valor inválido. Use ex: 150,00 ou deixe em branco.";
      } else if (!matchedType && fallbackType) {
        warning = `Tipo de apoio ajustado para ${fallbackType}.`;
      } else if (!type) {
        warning = 'Tipo não encontrado e a opção "Outros" não está cadastrada.';
      }

      return [
        {
          lineNumber: index + 1,
          beneficiaryName,
          beneficiaryId: beneficiary?.id,
          type,
          description,
          amountCents: parsedAmount ?? 0,
          valid,
          status: !beneficiary
            ? "Não encontrado"
            : !hasValidAmount
              ? "Valor inválido"
              : valid
                ? "Válida"
                : "Tipo inválido",
          warning,
        },
      ];
    });
  }, [beneficiaries, supportTypesByName, text]);

  const validRecords = preview.filter(
    (record): record is ParsedAttendance & { beneficiaryId: string } =>
      record.valid && Boolean(record.beneficiaryId),
  );

  const exportText = useMemo(
    () =>
      beneficiaries
        .map((beneficiary) => {
          const defaultType = beneficiary.category
            ? (supportTypesByName.get(normalizeValue(beneficiary.category)) ??
              beneficiary.category.trim())
            : "";
          return `${beneficiary.name} | ${defaultType} | `;
        })
        .join("\n"),
    [beneficiaries, supportTypesByName],
  );

  async function importAttendances() {
    if (validRecords.length === 0) {
      return;
    }

    setLoading(true);
    try {
      const result = await createAttendancesBulk(
        validRecords.map((record) => ({
          beneficiary_id: record.beneficiaryId,
          type: record.type,
          description: record.description,
          amount_cents: record.amountCents,
        })),
      );

      if (!result.success) {
        toast.error("Não foi possível importar os atendimentos.", {
          description: result.error,
        });
        return;
      }

      const skipped = preview.length - result.count;
      toast.success(`${result.count} atendimentos importados com sucesso.`, {
        description:
          skipped > 0
            ? `${skipped} linha(s) inválida(s) foram ignoradas.`
            : undefined,
      });
      setOpen(false);
      setText("");
      router.refresh();
    } catch (error) {
      toast.error("Não foi possível importar os atendimentos.", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
      });
    } finally {
      setLoading(false);
    }
  }

  async function copyExportText() {
    try {
      await navigator.clipboard.writeText(exportText);
      toast.success("Lista base de atendimentos copiada.");
    } catch (error) {
      toast.error("Não foi possível copiar a lista.", {
        description:
          error instanceof Error
            ? error.message
            : "Verifique a permissão do navegador.",
      });
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          setTab("import");
        }
      }}
    >
      <DialogTrigger
        render={
          <Button
            className="border-zinc-200 dark:border-zinc-700"
            variant="outline"
          >
            <ListPlus className="mr-2 h-4 w-4" />
            Cadastrar em Massa
          </Button>
        }
      />
      <DialogContent className="max-h-[85vh] overflow-y-auto border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Importar / Exportar Atendimentos</DialogTitle>
          <DialogDescription>
            Uma linha por atendimento: Nome do Assistido | Tipo de Apoio |
            Observação (opcional) | Valor (opcional).
          </DialogDescription>
        </DialogHeader>

        <div
          aria-label="Importar ou exportar texto"
          className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800"
          role="tablist"
        >
          <button
            aria-selected={tab === "import"}
            className={`rounded-md px-3 py-2 text-sm font-medium ${
              tab === "import"
                ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-white"
                : "text-zinc-500 dark:text-zinc-400"
            }`}
            onClick={() => setTab("import")}
            role="tab"
            type="button"
          >
            Importar Texto
          </button>
          <button
            aria-selected={tab === "export"}
            className={`rounded-md px-3 py-2 text-sm font-medium ${
              tab === "export"
                ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-white"
                : "text-zinc-500 dark:text-zinc-400"
            }`}
            onClick={() => setTab("export")}
            role="tab"
            type="button"
          >
            Exportar Texto
          </button>
        </div>

        {tab === "import" ? (
          <div className="space-y-4" role="tabpanel">
            <textarea
              aria-label="Atendimentos para importar"
              className="min-h-36 w-full resize-y rounded-md border border-zinc-200 bg-background p-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-zinc-700"
              onChange={(event) => setText(event.target.value)}
              placeholder={
                "Maria da Silva | Cesta Básica | Entrega mutirão sábado | 150,00\nJoão Souza | Orientação Social | Encaminhamento CRAS"
              }
              value={text}
            />

            <div>
              <h3 className="text-sm font-medium">Pré-visualização</h3>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {validRecords.length} válidos de {preview.length} linhas. Apenas
                linhas válidas serão importadas.
              </p>
            </div>

            <div className="max-h-64 overflow-auto rounded-md border border-zinc-200 dark:border-zinc-800">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="sticky top-0 bg-zinc-100 dark:bg-zinc-800">
                  <tr>
                    <th className="p-2">Status</th>
                    <th className="p-2">Assistido</th>
                    <th className="p-2">Tipo de Apoio</th>
                    <th className="p-2">Observação</th>
                    <th className="p-2 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((record) => (
                    <tr
                      className="border-t border-zinc-200 dark:border-zinc-800"
                      key={record.lineNumber}
                    >
                      <td
                        className={`p-2 font-medium ${
                          record.valid
                            ? record.warning
                              ? "text-amber-700 dark:text-amber-400"
                              : "text-green-700 dark:text-green-400"
                            : "text-red-600 dark:text-red-400"
                        }`}
                      >
                        {record.status}
                        {record.warning && (
                          <span className="block font-normal">
                            {record.warning}
                          </span>
                        )}
                      </td>
                      <td className="p-2">{record.beneficiaryName || "—"}</td>
                      <td className="p-2">{record.type || "—"}</td>
                      <td className="p-2">{record.description || "—"}</td>
                      <td className="p-2 text-right font-mono">
                        {record.amountCents > 0
                          ? formatCentsToBRL(record.amountCents)
                          : "—"}
                      </td>
                    </tr>
                  ))}
                  {preview.length === 0 && (
                    <tr>
                      <td
                        className="p-4 text-center text-zinc-500 dark:text-zinc-400"
                        colSpan={5}
                      >
                        As linhas importadas aparecerão aqui.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <Button
                disabled={loading || validRecords.length === 0}
                onClick={importAttendances}
                type="button"
              >
                {loading
                  ? "Importando..."
                  : `Importar ${validRecords.length} Atendimentos`}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3" role="tabpanel">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Assistidos cadastrados com seus tipos de apoio no formato{" "}
              <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs dark:bg-zinc-800">
                Nome | Tipo de Apoio | Observação | Valor
              </code>
              . Copie, preencha as colunas desejadas e importe na aba ao lado.
            </p>
            <textarea
              aria-label="Lista base de atendimentos para exportar"
              className="min-h-64 w-full resize-y rounded-md border border-zinc-200 bg-background p-3 font-mono text-sm outline-none dark:border-zinc-700"
              placeholder="Nenhum assistido cadastrado ainda."
              readOnly
              value={exportText}
            />
            <div className="flex justify-end">
              <Button
                disabled={!exportText}
                onClick={copyExportText}
                type="button"
                variant="outline"
              >
                Copiar Lista
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}