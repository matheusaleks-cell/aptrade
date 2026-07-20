import { History } from "lucide-react";

interface ConfigHistoryEntry {
  id: string;
  companyName: string;
  cvmLimit: number;
  iiRate: number;
  maintenanceMode: boolean;
  updatedByName: string | null;
  updatedByEmail: string | null;
  createdAt: Date | string;
}

export function ConfigHistoryTable({ history }: { history: ConfigHistoryEntry[] }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-4 border-b border-gray-100 pb-3">
        <History size={18} className="text-[#DF9A00]" />
        <h3 className="text-sm font-semibold text-gray-800">Histórico de Alterações</h3>
      </div>
      <p className="text-xs text-gray-500 mb-5 leading-relaxed">
        Cada alteração salva em qualquer aba desta tela gera uma nova versão completa da configuração — nada é sobrescrito, então é sempre possível auditar quem mudou o quê e quando.
      </p>

      {history.length === 0 ? (
        <p className="text-sm text-gray-400">Nenhuma configuração foi salva ainda — os valores em uso são os padrões de fábrica.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-2 px-3 font-medium text-gray-500">Data</th>
                <th className="text-left py-2 px-3 font-medium text-gray-500">Alterado por</th>
                <th className="text-left py-2 px-3 font-medium text-gray-500">Empresa</th>
                <th className="text-right py-2 px-3 font-medium text-gray-500">Limite CVM</th>
                <th className="text-right py-2 px-3 font-medium text-gray-500">II</th>
                <th className="text-center py-2 px-3 font-medium text-gray-500">Manutenção</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h, i) => (
                <tr key={h.id} className={`border-b border-gray-50 ${i === 0 ? "bg-emerald-50/40" : ""}`}>
                  <td className="py-2 px-3 text-gray-700">
                    {new Date(h.createdAt).toLocaleString("pt-BR")}
                    {i === 0 && <span className="ml-2 text-[10px] font-bold text-emerald-600 uppercase">Vigente</span>}
                  </td>
                  <td className="py-2 px-3 text-gray-600">
                    {h.updatedByName ? (
                      <>
                        <span className="font-medium text-gray-700">{h.updatedByName}</span>
                        <span className="block text-[11px] text-gray-400">{h.updatedByEmail}</span>
                      </>
                    ) : (
                      <span className="text-gray-400">Valor de fábrica</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-gray-600">{h.companyName}</td>
                  <td className="py-2 px-3 text-right text-gray-600">
                    {h.cvmLimit.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                  </td>
                  <td className="py-2 px-3 text-right text-gray-600">{(h.iiRate * 100).toFixed(2)}%</td>
                  <td className="py-2 px-3 text-center">
                    {h.maintenanceMode ? (
                      <span className="text-xs font-semibold text-red-600">Ativo</span>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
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
