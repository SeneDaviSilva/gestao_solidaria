"use client";

import { useState } from "react";
import * as XLSX from "xlsx";
import { FileSpreadsheet, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getFullBackupData } from "@/services/settings";
import { getOrganizationHeaderRows } from "@/utils/excel";

function setColumnWidths(
  worksheet: XLSX.WorkSheet,
  headers: string[],
  records: (string | number | boolean)[][],
) {
  worksheet["!cols"] = headers.map((header, columnIndex) => {
    const maxLength = records.reduce(
      (max, row) => Math.max(max, String(row[columnIndex] ?? "").length),
      header.length,
    );
    return { wch: Math.min(40, Math.max(maxLength + 3, 14)) };
  });
}

export function FullBackupButton() {
  const [loading, setLoading] = useState(false);

  async function downloadBackup() {
    setLoading(true);
    try {
      const { beneficiaries, attendances, orgSettings } =
        await getFullBackupData();
      const beneficiaryHeaders = [
        "Nome",
        "Contato (WhatsApp)",
        "Categoria",
        "Data de Cadastro",
        "Registrado por",
      ];
      const attendanceHeaders = [
        "Assistido",
        "Tipo de Apoio",
        "Valor (R$)",
        "Observações",
        "Data",
        "Registrado por",
      ];
      const beneficiaryRows = beneficiaries.map((person) => [
        person.name,
        person.contact ?? "",
        person.category ?? "",
        new Date(person.created_at).toLocaleDateString("pt-BR"),
        person.created_by_name || "Sistema",
      ]);
      const attendanceRows = attendances.map((record) => [
        record.beneficiaries?.name ?? "",
        record.type,
        Number(((record.amount_cents || 0) / 100).toFixed(2)),
        record.description ?? "",
        new Date(record.date).toLocaleDateString("pt-BR"),
        record.created_by_name || "Sistema",
      ]);
      const totalAmountCents = attendances.reduce(
        (sum, record) => sum + (record.amount_cents || 0),
        0,
      );

      const orgHeaderRows = getOrganizationHeaderRows(orgSettings);
      const beneficiarySheetRows = [
        ...orgHeaderRows,
        beneficiaryHeaders,
        ...beneficiaryRows,
      ];
      const attendanceSheetRows: (string | number | boolean)[][] = [
        ...orgHeaderRows,
        attendanceHeaders,
        ...attendanceRows,
      ];

      if (attendanceRows.length > 0) {
        attendanceSheetRows.push([]);
        attendanceSheetRows.push([
          "TOTAL GERAL",
          "",
          Number((totalAmountCents / 100).toFixed(2)),
          "",
          "",
          "",
        ]);
      }

      const beneficiarySheet = XLSX.utils.aoa_to_sheet(beneficiarySheetRows);
      const attendanceSheet = XLSX.utils.aoa_to_sheet(attendanceSheetRows);

      const startDataRow = orgHeaderRows.length + 1;
      for (
        let rowIndex = startDataRow;
        rowIndex < attendanceSheetRows.length;
        rowIndex += 1
      ) {
        const cellAddress = XLSX.utils.encode_cell({ r: rowIndex, c: 2 });
        const cell = attendanceSheet[cellAddress];
        if (cell && typeof cell.v === "number") {
          cell.z = '"R$ "#,##0.00';
        }
      }

      setColumnWidths(
        beneficiarySheet,
        beneficiaryHeaders,
        beneficiarySheetRows,
      );
      setColumnWidths(
        attendanceSheet,
        attendanceHeaders,
        attendanceSheetRows,
      );

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, beneficiarySheet, "Assistidos");
      XLSX.utils.book_append_sheet(workbook, attendanceSheet, "Atendimentos");
      XLSX.writeFile(
        workbook,
        `backup-gestao-solidaria-${new Date().toISOString().slice(0, 10)}.xlsx`,
      );
      toast.success("Backup geral baixado com sucesso.");
    } catch (error) {
      toast.error("Não foi possível gerar o backup.", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      disabled={loading}
      onClick={downloadBackup}
      type="button"
      variant="outline"
    >
      {loading ? (
        <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
      ) : (
        <FileSpreadsheet className="mr-2 h-4 w-4" />
      )}
      {loading ? "Gerando backup..." : "Baixar Backup Completo (.xlsx)"}
    </Button>
  );
}