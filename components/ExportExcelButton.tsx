"use client";

import * as XLSX from "xlsx";
import { FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getOrganizationHeaderRows,
  type OrganizationExcelSettings,
} from "@/utils/excel";

export function ExportExcelButton({
  data,
  fileName,
  sheetName,
  columns,
  orgSettings,
  currencyColumns = [],
  summaryRow,
}: {
  data: Record<string, unknown>[];
  fileName: string;
  sheetName: string;
  columns?: string[];
  orgSettings?: OrganizationExcelSettings;
  currencyColumns?: string[];
  summaryRow?: Record<string, string | number>;
}) {
  function exportToExcel() {
    const headers = columns ?? Object.keys(data[0] ?? {});
    const headerRows = getOrganizationHeaderRows(orgSettings);
    const rows: (string | number | boolean)[][] = [...headerRows];

    if (headers.length > 0) {
      rows.push(headers);
      for (const record of data) {
        rows.push(
          headers.map((header) => {
            const value = record[header];
            return typeof value === "string" ||
              typeof value === "number" ||
              typeof value === "boolean"
              ? value
              : value == null
                ? ""
                : String(value);
          }),
        );
      }

      if (summaryRow && data.length > 0) {
        rows.push([]);
        rows.push(
          headers.map((header) => {
            const value = summaryRow[header];
            return value == null ? "" : value;
          }),
        );
      }
    }

    const worksheet = XLSX.utils.aoa_to_sheet(rows);

    if (currencyColumns.length > 0 && headers.length > 0) {
      const startDataRow = headerRows.length + 1;
      for (let rowIndex = startDataRow; rowIndex < rows.length; rowIndex += 1) {
        currencyColumns.forEach((colName) => {
          const colIndex = headers.indexOf(colName);
          if (colIndex === -1) return;
          const cellAddress = XLSX.utils.encode_cell({
            r: rowIndex,
            c: colIndex,
          });
          const cell = worksheet[cellAddress];
          if (cell && typeof cell.v === "number") {
            cell.z = '"R$ "#,##0.00';
          }
        });
      }
    }

    worksheet["!cols"] = headers.map((header, columnIndex) => {
      const maxContentLength = rows.reduce(
        (max, row) => Math.max(max, String(row[columnIndex] ?? "").length),
        header.length,
      );
      return { wch: Math.min(40, Math.max(maxContentLength + 3, 14)) };
    });

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
    XLSX.writeFile(workbook, `${fileName}.xlsx`);
  }

  return (
    <Button onClick={exportToExcel} type="button" variant="outline">
      <FileSpreadsheet className="mr-2 h-4 w-4" />
      Extrair para Planilha
    </Button>
  );
}