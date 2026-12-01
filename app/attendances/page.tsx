import { redirect } from "next/navigation";
import { canCurrentUserManageAttendances } from "@/utils/supabase/permissions";
import { Suspense } from "react";
import { AddAttendanceDialog } from "@/components/AddAttendanceDialog";
import { AttendanceDetailsCell  } from "@/components/AttendanceDetailsCell";
import { BulkAttendancesDialog } from "@/components/BulkAttendancesDialog";
import { DeleteRecordButton } from "@/components/DeleteRecordButton";
import { EditAttendanceDialog } from "@/components/EditAttendanceDialog";
import { ExportExcelButton } from "@/components/ExportExcelButton";
import { SortControls } from "@/components/SortControls";
import { SortableHeader } from "@/components/SortableHeader";
import { TableFilters } from "@/components/ui/TableFilters";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  deleteAttendance,
  getAttendances,
} from "@/services/attendances";
import { getBeneficiaries } from "@/services/beneficiaries";
import { getOrganizationSettings } from "@/services/settings";
import { getSupportTypes } from "@/services/supportTypes";
import { formatCentsToBRL } from "@/utils/currency";
import { resolveSortBy, resolveSortOrder } from "@/utils/sorting";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function AttendancesPage({ searchParams }: PageProps) {
  return (
    <Suspense
      fallback={
        <Card>
          <CardContent className="py-8 text-center text-zinc-500">
            Carregando atendimentos...
          </CardContent>
        </Card>
      }
    >
      <AttendanceContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AttendanceContent({ searchParams }: PageProps) {
  const authorized = await canCurrentUserManageAttendances();
  if (!authorized) {
    redirect("/");
  }
  const resolvedParams = await searchParams;
  const query =
    typeof resolvedParams.q === "string" ? resolvedParams.q : undefined;
  const type =
    typeof resolvedParams.type === "string" ? resolvedParams.type : undefined;
  const sortBy = resolveSortBy(
    typeof resolvedParams.sort === "string" ? resolvedParams.sort : null,
  );
  const sortOrder = resolveSortOrder(
    typeof resolvedParams.order === "string" ? resolvedParams.order : null,
  );
  const [attendances, beneficiaries, supportTypes, orgSettings] =
    await Promise.all([
      getAttendances(query, type, sortBy, sortOrder),
      getBeneficiaries(),
      getSupportTypes(),
      getOrganizationSettings(),
    ]);
 const mappedBeneficiaries = beneficiaries.map(({ id, name, category }) => ({
    id,
    name,
    category,
  }));

  const totalAmountCents = attendances.reduce(
    (sum, record) => sum + (record.amount_cents || 0),
    0,
  );

  const exportData = attendances.map((record) => ({
    Assistido: record.beneficiaries?.name || "Desconhecido",
    "Apoio Concedido": record.type,
    "Valor (R$)": Number(((record.amount_cents || 0) / 100).toFixed(2)),
    Detalhes: record.description || "—",
    Data: new Date(record.date).toLocaleDateString("pt-BR"),
    "Registrado por": record.created_by_name || "Sistema",
  }));

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Atendimentos</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Histórico de entregas e serviços prestados.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <ExportExcelButton
            columns={[
              "Assistido",
              "Apoio Concedido",
              "Valor (R$)",
              "Detalhes",
              "Data",
              "Registrado por",
            ]}
            currencyColumns={["Valor (R$)"]}
            data={exportData}
            fileName="atendimentos"
            orgSettings={orgSettings}
            sheetName="Atendimentos"
            summaryRow={{
              Assistido: "TOTAL GERAL",
              "Valor (R$)": Number((totalAmountCents / 100).toFixed(2)),
            }}
          />
          <BulkAttendancesDialog
            beneficiaries={mappedBeneficiaries}
            supportTypes={supportTypes}
          />
          <AddAttendanceDialog
            beneficiaries={mappedBeneficiaries}
            supportTypes={supportTypes}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <TableFilters showTypeFilter />
        <SortControls
          options={[
            { value: "created_at", label: "Ordem de Adição" },
            { value: "name", label: "Nome" },
            { value: "category", label: "Tipo de Apoio" },
            { value: "amount", label: "Valor" },
            { value: "date", label: "Data" },
          ]}
        />
      </div>

      <Card className="border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <CardHeader>
          <CardTitle className="text-lg font-medium">
            Histórico de Atendimentos
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <SortableHeader sortBy="name">Assistido</SortableHeader>
                  <SortableHeader sortBy="category">
                    Apoio Concedido
                  </SortableHeader>
                  <TableHead>Detalhes</TableHead>
                  <SortableHeader className="text-right" sortBy="amount">
                    Valor
                  </SortableHeader>
                  <SortableHeader className="text-right" sortBy="date">
                    Data
                  </SortableHeader>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendances.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="font-medium">
                      {record.beneficiaries?.name || "Desconhecido"}
                    </TableCell>
                    <TableCell>{record.type}</TableCell>
                    <TableCell>
                      <AttendanceDetailsCell
                        beneficiaryName={
                          record.beneficiaries?.name || "Desconhecido"
                        }
                        createdByName={record.created_by_name}
                        date={record.date}
                        description={record.description}
                        type={record.type}
                      />
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {record.amount_cents > 0 ? (
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                          {formatCentsToBRL(record.amount_cents)}
                        </span>
                      ) : (
                        <span className="text-zinc-400 dark:text-zinc-500">
                          —
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {new Date(record.date).toLocaleDateString("pt-BR")}
                      <div className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
                        por {record.created_by_name || "Sistema"}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <EditAttendanceDialog
                          attendance={{
                            id: record.id,
                            beneficiary_id: record.beneficiary_id,
                            type: record.type,
                            description: record.description,
                            amount_cents: record.amount_cents,
                          }}
                          beneficiaries={mappedBeneficiaries}
                          supportTypes={supportTypes}
                        />
                        <DeleteRecordButton
                          confirmMessage="Tem certeza de que deseja enviar este atendimento para a lixeira?"
                          id={record.id}
                          onDelete={deleteAttendance}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {attendances.length === 0 && (
                  <TableRow>
                    <TableCell
                      className="py-8 text-center text-zinc-500 dark:text-zinc-400"
                      colSpan={6}
                    >
                      Nenhum atendimento encontrado.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}