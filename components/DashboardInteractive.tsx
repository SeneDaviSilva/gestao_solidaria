"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CircleDollarSign,
  HeartHandshake,
  Scale,
  TrendingUp,
  Users,
} from "lucide-react";
import { AddBeneficiaryDialog } from "@/components/AddBeneficiaryDialog";
import { AddAttendanceDialog } from "@/components/AddAttendanceDialog";
import { AttendanceDetailsCell } from "@/components/AttendanceDetailsCell";
import { Input } from "@/components/ui/input";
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
import { formatCentsToBRL } from "@/utils/currency";

type Beneficiary = {
  id: string;
  name: string;
  category?: string | null;
  created_at: string;
};

type Attendance = {
  id: string;
  type: string;
  amount_cents: number;
  date: string;
  created_at: string;
  description: string | null;
  created_by_name: string | null;
  beneficiaries?: { name: string } | { name: string }[] | null;
};

type SupportType = { id: string; name: string };

type Period = "7" | "30" | "year" | "all";

const DONUT_COLORS = [
  "#10b981", // emerald-500
  "#3b82f6", // blue-500
  "#f59e0b", // amber-500
  "#8b5cf6", // violet-500
  "#f43f5e", // rose-500
  "#06b6d4", // cyan-500
  "#f97316", // orange-500
  "#14b8a6", // teal-500
];

function beneficiaryName(attendance: Attendance) {
  return Array.isArray(attendance.beneficiaries)
    ? attendance.beneficiaries[0]?.name
    : attendance.beneficiaries?.name;
}

export function DashboardInteractive({
  attendances,
  beneficiaries,
  supportTypes,
  canManageAttendances = false,
}: {
  attendances: Attendance[];
  beneficiaries: Beneficiary[];
  supportTypes: SupportType[];
  canManageAttendances?: boolean;
}) {
  const [period, setPeriod] = useState<Period>("30");
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [hoveredDonutType, setHoveredDonutType] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const periodAttendances = useMemo(() => {
    if (period === "all") return attendances;

    const now = new Date();
    let start: Date;
    if (period === "year") {
      start = new Date(now.getFullYear(), 0, 1);
    } else {
      start = new Date(now);
      start.setDate(now.getDate() - (period === "7" ? 7 : 30));
    }

    return attendances.filter((attendance) => {
      const date = new Date(attendance.created_at || attendance.date);
      return !Number.isNaN(date.getTime()) && date >= start;
    });
  }, [attendances, period]);

  const periodBeneficiaries = useMemo(() => {
    if (period === "all") return beneficiaries;
    const now = new Date();
    let start: Date;
    if (period === "year") {
      start = new Date(now.getFullYear(), 0, 1);
    } else {
      start = new Date(now);
      start.setDate(now.getDate() - (period === "7" ? 7 : 30));
    }
    return beneficiaries.filter((beneficiary) => {
      const date = new Date(beneficiary.created_at);
      return !Number.isNaN(date.getTime()) && date >= start;
    });
  }, [beneficiaries, period]);

  const typeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    periodAttendances.forEach((attendance) => {
      counts.set(attendance.type, (counts.get(attendance.type) || 0) + 1);
    });
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [periodAttendances]);

  const amountByType = useMemo(() => {
    const totals = new Map<string, { amountCents: number; count: number }>();
    periodAttendances.forEach((attendance) => {
      const cents = attendance.amount_cents || 0;
      if (cents <= 0) return;
      const current = totals.get(attendance.type) ?? {
        amountCents: 0,
        count: 0,
      };
      totals.set(attendance.type, {
        amountCents: current.amountCents + cents,
        count: current.count + 1,
      });
    });

    return [...totals.entries()]
      .map(([name, info], index) => ({
        name,
        amountCents: info.amountCents,
        count: info.count,
        color: DONUT_COLORS[index % DONUT_COLORS.length],
      }))
      .sort((a, b) => b.amountCents - a.amountCents);
  }, [periodAttendances]);

  const periodAmountCents = useMemo(
    () =>
      periodAttendances.reduce(
        (sum, attendance) => sum + (attendance.amount_cents || 0),
        0,
      ),
    [periodAttendances],
  );

  const totalAmountCents = useMemo(
    () =>
      attendances.reduce(
        (sum, attendance) => sum + (attendance.amount_cents || 0),
        0,
      ),
    [attendances],
  );

  const mostDemanded = typeCounts[0]?.name || "Sem dados";
  const maxTypeCount = typeCounts[0]?.count || 0;
  const average =
    periodBeneficiaries.length > 0
      ? periodAttendances.length / periodBeneficiaries.length
      : 0;

  const recent = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("pt-BR");
    return periodAttendances
      .filter((attendance) =>
        typeFilter ? attendance.type === typeFilter : true,
      )
      .filter((attendance) => {
        if (!normalizedSearch) return true;
        return (beneficiaryName(attendance) || "")
          .toLocaleLowerCase("pt-BR")
          .includes(normalizedSearch);
      })
      .slice(0, 15);
  }, [periodAttendances, search, typeFilter]);

  const activeDonutSlice =
    amountByType.find((item) => item.name === hoveredDonutType) ??
    amountByType.find((item) => item.name === typeFilter) ??
    null;

  const donutRadius = 70;
  const donutCircumference = 2 * Math.PI * donutRadius;

  const donutSegments = useMemo(() => {
    if (periodAmountCents <= 0) return [];
    let accumulatedOffset = 0;

    return amountByType.map((slice) => {
      const fraction = slice.amountCents / periodAmountCents;
      const rawLength = fraction * donutCircumference;
      const gap = amountByType.length > 1 && rawLength > 6 ? 2.5 : 0;
      const dashLength = Math.max(rawLength - gap, 1);
      const segment = {
        ...slice,
        percentage: fraction * 100,
        dashArray: `${dashLength} ${donutCircumference}`,
        dashOffset: -accumulatedOffset,
      };
      accumulatedOffset += rawLength;
      return segment;
    });
  }, [amountByType, donutCircumference, periodAmountCents]);

  const periodOptions: { value: Period; label: string }[] = [
    { value: "7", label: "Últimos 7 dias" },
    { value: "30", label: "Últimos 30 dias" },
    { value: "year", label: "Este Ano" },
    { value: "all", label: "Todo o período" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Visão Geral</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Indicadores e atividades recentes da ONG.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <AddBeneficiaryDialog supportTypes={supportTypes} />
          {canManageAttendances && (
  <AddAttendanceDialog
    beneficiaries={beneficiaries.map(({ id, name, category }) => ({
      id,
      name,
      category,
    }))}
    supportTypes={supportTypes}
  />
)}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {periodOptions.map((option) => (
          <button
            className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
              period === option.value
                ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : "border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
            key={option.value}
            onClick={() => setPeriod(option.value)}
            type="button"
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <KpiCard
          icon={<Users className="h-4 w-4" />}
          label="Total de Assistidos"
          value={periodBeneficiaries.length}
        />
        <KpiCard
          icon={<HeartHandshake className="h-4 w-4" />}
          label="Atendimentos Realizados"
          subtitle={`${attendances.length} no total geral`}
          value={periodAttendances.length}
        />
        <KpiCard
          icon={<CircleDollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
          label="Valor Registrado"
          subtitle={`Total geral: ${formatCentsToBRL(totalAmountCents)}`}
          value={
            <span className="text-emerald-700 dark:text-emerald-400">
              {formatCentsToBRL(periodAmountCents)}
            </span>
          }
        />
        <KpiCard
          icon={<TrendingUp className="h-4 w-4" />}
          label="Apoio Mais Demandado"
          value={mostDemanded}
        />
        <KpiCard
          icon={<Scale className="h-4 w-4" />}
          label="Média por Assistido"
          value={average.toFixed(1)}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Valores por Tipo de Apoio
            </CardTitle>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Clique em uma categoria para filtrar os atendimentos abaixo.
            </p>
          </CardHeader>
          <CardContent>
            {donutSegments.length === 0 ? (
              <div className="flex min-h-56 flex-col items-center justify-center rounded-lg border border-dashed border-zinc-200 p-6 text-center dark:border-zinc-800">
                <CircleDollarSign className="mb-2 h-8 w-8 text-zinc-400" />
                <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Nenhum valor registrado neste período
                </p>
                <p className="mt-1 max-w-xs text-xs text-zinc-500 dark:text-zinc-400">
                  Ao registrar ou editar um atendimento, preencha o campo
                  opcional de valor para visualizar a distribuição aqui.
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
                <div className="relative h-48 w-48 shrink-0">
                  <svg
                    aria-label="Gráfico Donut de valores por tipo de apoio"
                    className="h-full w-full -rotate-90 transform"
                    viewBox="0 0 200 200"
                  >
                    <circle
                      className="stroke-zinc-100 dark:stroke-zinc-800"
                      cx="100"
                      cy="100"
                      fill="transparent"
                      r={donutRadius}
                      strokeWidth="26"
                    />
                    {donutSegments.map((segment) => {
                      const isDimmed =
                        (hoveredDonutType &&
                          hoveredDonutType !== segment.name) ||
                        (!hoveredDonutType &&
                          typeFilter &&
                          typeFilter !== segment.name);

                      return (
                        <circle
                          className="cursor-pointer transition-opacity duration-200"
                          cx="100"
                          cy="100"
                          fill="transparent"
                          key={segment.name}
                          onClick={() =>
                            setTypeFilter(
                              typeFilter === segment.name ? null : segment.name,
                            )
                          }
                          onMouseEnter={() => setHoveredDonutType(segment.name)}
                          onMouseLeave={() => setHoveredDonutType(null)}
                          r={donutRadius}
                          stroke={segment.color}
                          strokeDasharray={segment.dashArray}
                          strokeDashoffset={segment.dashOffset}
                          strokeWidth="26"
                          style={{ opacity: isDimmed ? 0.35 : 1 }}
                        />
                      );
                    })}
                  </svg>

                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                    <span className="line-clamp-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      {activeDonutSlice ? activeDonutSlice.name : "Total no período"}
                    </span>
                    <span className="mt-0.5 text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                      {formatCentsToBRL(
                        activeDonutSlice
                          ? activeDonutSlice.amountCents
                          : periodAmountCents,
                      )}
                    </span>
                    {activeDonutSlice && (
                      <span className="mt-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        {(
                          (activeDonutSlice.amountCents / periodAmountCents) *
                          100
                        ).toFixed(1)}
                        %
                      </span>
                    )}
                  </div>
                </div>

                <div className="w-full flex-1 space-y-2">
                  {donutSegments.map((segment) => {
                    const active = typeFilter === segment.name;
                    return (
                      <button
                        className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                          active
                            ? "bg-zinc-100 ring-1 ring-zinc-900 dark:bg-zinc-800 dark:ring-zinc-100"
                            : "hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                        }`}
                        key={segment.name}
                        onClick={() =>
                          setTypeFilter(active ? null : segment.name)
                        }
                        onMouseEnter={() => setHoveredDonutType(segment.name)}
                        onMouseLeave={() => setHoveredDonutType(null)}
                        type="button"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: segment.color }}
                          />
                          <span className="truncate font-medium">
                            {segment.name}
                          </span>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                            {formatCentsToBRL(segment.amountCents)}
                          </span>
                          <span className="ml-1.5 text-zinc-500 dark:text-zinc-400">
                            ({segment.percentage.toFixed(0)}%)
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Quantidade por Tipo de Apoio
            </CardTitle>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Volume total de atendimentos realizados por categoria.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {typeCounts.length === 0 ? (
              <p className="text-sm text-zinc-500">
                Nenhum atendimento no período.
              </p>
            ) : (
              typeCounts.map(({ name, count }) => {
                const percentage =
                  periodAttendances.length > 0
                    ? (count / periodAttendances.length) * 100
                    : 0;
                const active = typeFilter === name;
                return (
                  <button
                    className={`w-full rounded-md p-2 text-left transition-colors ${
                      active
                        ? "bg-zinc-100 ring-1 ring-zinc-900 dark:bg-zinc-800 dark:ring-zinc-100"
                        : "hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                    }`}
                    key={name}
                    onClick={() => setTypeFilter(active ? null : name)}
                    type="button"
                  >
                    <div className="mb-1 flex justify-between gap-2 text-sm">
                      <span className="font-medium">{name}</span>
                      <span className="text-zinc-500 dark:text-zinc-400">
                        {count} · {percentage.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-zinc-900 dark:bg-zinc-100"
                        style={{ width: `${(count / maxTypeCount) * 100}%` }}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Últimos 15 Atendimentos</CardTitle>
            {typeFilter && (
              <button
                className="mt-2 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                onClick={() => setTypeFilter(null)}
                type="button"
              >
                Filtrando por: {typeFilter} ✕
              </button>
            )}
          </div>
          <Link
            className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            href="/history"
          >
            Ver histórico completo →
          </Link>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            className="max-w-sm"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar pelo nome do assistido..."
            value={search}
          />
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Assistido</TableHead>
                  <TableHead>Tipo de Apoio</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="text-right">Data</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent.map((attendance) => (
                  <TableRow key={attendance.id}>
                    <TableCell>
                      {beneficiaryName(attendance) || "Não identificado"}
                    </TableCell>
                    <TableCell>{attendance.type}</TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {attendance.amount_cents > 0 ? (
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                          {formatCentsToBRL(attendance.amount_cents)}
                        </span>
                      ) : (
                        <span className="text-zinc-400 dark:text-zinc-500">
                          —
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {new Date(attendance.date).toLocaleDateString("pt-BR")}
                      {attendance.created_by_name && (
                        <div className="mt-0.5 text-xs text-zinc-400">
                          por {attendance.created_by_name}
                        </div>
                      )}
                      <AttendanceDetailsCell
                        alwaysShowDetailsButton
                        beneficiaryName={
                          beneficiaryName(attendance) || "Não identificado"
                        }
                        createdByName={attendance.created_by_name}
                        date={attendance.date}
                        description={attendance.description}
                        type={attendance.type}
                      />
                    </TableCell>
                  </TableRow>
                ))}
                {recent.length === 0 && (
                  <TableRow>
                    <TableCell
                      className="py-6 text-center text-zinc-500"
                      colSpan={4}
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

function KpiCard({
  icon,
  label,
  value,
  subtitle,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  subtitle?: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
          {label}
        </CardTitle>
        <span className="text-zinc-400 dark:text-zinc-500">{icon}</span>
      </CardHeader>
      <CardContent>
        <div className="text-xl font-semibold">{value}</div>
        {subtitle && (
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {subtitle}
          </p>
        )}
      </CardContent>
    </Card>
  );
}