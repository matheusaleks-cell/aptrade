"use client";

import { FileText, FileDown } from "lucide-react";
import { toast } from "sonner";
import { getMyOperationDocumentContent } from "@/lib/actions-project-owner";

interface OperationDocument {
  id: string;
  name: string;
  category: string;
  type: string;
}

export function OperationDocumentsList({ documents }: { documents: OperationDocument[] }) {
  if (documents.length === 0) return null;

  async function handleDownload(id: string, fallbackName: string) {
    const res = await getMyOperationDocumentContent(id);
    if (res?.error || (!res?.base64Data && !res?.downloadUrl)) {
      toast.error(res?.error || "Erro ao baixar.");
      return;
    }
    const link = document.createElement("a");
    link.href = res.downloadUrl || res.base64Data!;
    link.download = res.name || fallbackName;
    if (res.downloadUrl) link.target = "_blank";
    link.click();
  }

  return (
    <div className="p-6 rounded-[28px] border border-white/[0.06] bg-white/[0.02] shadow-2xl space-y-4">
      <div className="flex items-center gap-2 mb-2 border-b border-white/5 pb-3">
        <FileText size={14} className="text-slate-400" />
        <h2 className="text-sm font-semibold text-white">Documentos e Invoices da Operação</h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {documents.map((doc) => (
          <div
            key={doc.id}
            className="flex items-center justify-between p-4 rounded-2xl border border-white/[0.03] bg-white/[0.015] hover:bg-white/[0.025] transition-all"
          >
            <div className="min-w-0 flex-1 pr-3">
              <p className="text-xs font-bold text-slate-200 truncate">{doc.name}</p>
              <p className="text-[10px] text-slate-500 mt-1">
                Categoria: {doc.category} · Tipo: {doc.type}
              </p>
            </div>
            <button
              onClick={() => handleDownload(doc.id, doc.name)}
              className="p-2 hover:bg-white/5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
              title="Baixar Documento"
            >
              <FileDown size={16} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
