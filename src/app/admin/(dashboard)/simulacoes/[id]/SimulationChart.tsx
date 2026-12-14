"use client";

import { ResponsiveContainer, ComposedChart, Area, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { formatBRL } from "@/lib/calculations";

interface Point {
  name: string;
  lucro: number;
  investidorAcumulado: number;
}

const labelOf = (v: string) => (v === "lucro" ? "Lucro líquido do lote" : "Ganho acumulado do investidor");

function ChartBody({ data, width, height, interactive }: { data: Point[]; width?: number; height?: number; interactive: boolean }) {
  return (
    <ComposedChart data={data} width={width} height={height} margin={{ top: 8, right: 16, left: 8, bottom: 4 }}>
      <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" vertical={false} />
      <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={{ stroke: "#e2e8f0" }} />
      <YAxis
        tick={{ fontSize: 11, fill: "#64748b" }}
        tickLine={false}
        axisLine={false}
        tickFormatter={(v) => `R$ ${(Number(v) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}k`}
        width={64}
      />
      {interactive && (
        <Tooltip
          formatter={(value, name) => [formatBRL(Number(value)), labelOf(String(name))]}
          contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e5e7eb" }}
        />
      )}
      <Legend verticalAlign="top" height={28} formatter={(v) => labelOf(String(v))} wrapperStyle={{ fontSize: 12 }} />
      <Bar dataKey="lucro" fill="#94a3b8" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
      <Area
        type="monotone"
        dataKey="investidorAcumulado"
        stroke="#059669"
        strokeWidth={2}
        fill="#10b981"
        fillOpacity={0.15}
        isAnimationActive={false}
      />
    </ComposedChart>
  );
}

/** Lucro líquido por lote (barras) e ganho acumulado do investidor (área). */
export function SimulationChart({ data }: { data: Point[] }) {
  if (data.length === 0) return null;
  return (
    <>
      {/* Tela: acompanha a largura da página */}
      <div className="h-[300px] w-full print:hidden">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ChartBody data={data} interactive />
        </ResponsiveContainer>
      </div>
      {/* Impressão: tamanho fixo que cabe na largura útil do A4 (não depende da largura da tela) */}
      <div className="hidden print:block">
        <ChartBody data={data} width={690} height={125} interactive={false} />
      </div>
    </>
  );
}
