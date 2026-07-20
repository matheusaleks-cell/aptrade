"use client";

import { useState, useMemo } from "react";
import { ClipboardList, Download, Search } from "lucide-react";

interface AuditLogEntry {
  id: string;
  actorName: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string | null;
  createdAt: Date | string;
}

const actionLabels: Record<string, string> = {
  INVESTMENT_CONFIRMED: "Aporte confirmado",
  INVESTMENT_CANCELLED: "Aporte cancelado",
  WITHDRAWAL_APPROVED: "Saque aprovado",
  WITHDRAWAL_REJECTED: "Saque rejeitado",
  WITHDRAWAL_PAID: "Saque pago",
  INVESTOR_DELETED: "Investidor excluído",
  INVESTOR_PASSWORD_RESET: "Senha de investidor redefinida",
  PROJECT_OWNER_DELETED: "Tomador excluído",
  PROJECT_OWNER_PASSWORD_RESET: "Senha de tomador redefinida",
  PROJECT_OWNER_ACCESS_APPROVED: "Acesso de tomador aprovado",
  SIMULATION_ACCEPTED: "Simulação aceita",
  SIMULATION_REJECTED: "Simulação recusada",
  CYCLE_CLOSED: "Ciclo de venda fechado",
  CONFIG_RESET_TO_DEFAULTS: "Configurações restauradas ao padrão",
};

function exportCsv(rows: AuditLogEntry[]) {
  if (rows.length === 0) return;
  const headers = ["Data", "Ação", "Executado por", "E-mail", "Entidade", "ID da Entidade", "Detalhes"];
  const lines = rows.map((r) =>
    [
      new Date(r.createdAt).toLocaleString("pt-BR"),
      actionLabels[r.action] || r.action,
      r.actorName,
      r.actorEmail,
      r.entityType,
      r.entityId ?? "",
      (r.details ?? "").replace(/"/g, '""'),
    ]
      .map((v) => `"${v}"`)
      .join(",")
  );
  const csv = [headers.join(","), ...lines].join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `log_auditoria_${Date.now()}.csv`;
  link.click();
}

export function AuditLogTable({ entries }: { entries: AuditLogEntry[] }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    if (!query.trim()) return entries;
    const q = query.toLowerCase();
    return entries.filter(
      (e) =>
        e.actorName.toLowerCase().includes(q) ||
        e.actorEmail.toLowerCase().includes(q) ||
        e.entityType.toLowerCase().includes(q) ||
        (actionLabels[e.action] || e.action).toLowerCase().includes(q)
    );
  }, [entries, query]);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4 border-b border-gray-100 pb-3">
        <div className="flex items-center gap-2">
          <ClipboardList size={18} className="text-[#DF9A00]" />
          <h3 className="text-sm font-semibold text-gray-800">Log de Auditoria</h3>
        </div>
        <button
          onClick={() => exportCsv(filtered)}
          disabled={filtered.length === 0}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-600 rounded-lg text-xs font-medium disabled:opacity-40"
        >
          <Download size={13} /> Exportar CSV
        </button>
      </div>

      <p className="text-xs text-gray-500 mb-4 leading-relaxed">
        Registro das ações administrativas mais sensíveis do sistema: aprovações e rejeições financeiras, exclusões de conta, redefinições de senha e decisões sobre simulações/ciclos. Cada linha é permanente e não pode ser editada.
      </p>

      <div className="relative mb-4 max-w-sm">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filtrar por ação, admin ou entidade..."
          className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-gray-400">Nenhum registro encontrado.</p>
      ) : (
        <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-gray-200">
                <th className="text-left py-2 px-2 font-medium text-gray-500">Data</th>
                <th className="text-left py-2 px-2 font-medium text-gray-500">Ação</th>
                <th className="text-left py-2 px-2 font-medium text-gray-500">Executado por</th>
                <th className="text-left py-2 px-2 font-medium text-gray-500">Entidade</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => (
                <tr key={e.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="py-2 px-2 whitespace-nowrap text-gray-600">
                    {new Date(e.createdAt).toLocaleString("pt-BR")}
                  </td>
                  <td className="py-2 px-2 font-medium text-gray-700">{actionLabels[e.action] || e.action}</td>
                  <td className="py-2 px-2 text-gray-600">
                    {e.actorName}
                    <span className="block text-[10px] text-gray-400">{e.actorEmail}</span>
                  </td>
                  <td className="py-2 px-2 text-gray-500">
                    {e.entityType}
                    {e.entityId && <span className="block text-[10px] text-gray-400 truncate max-w-[140px]">{e.entityId}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
