"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  uploadMyCompanyDocument,
  deleteMyCompanyDocument,
  getMyCompanyDocumentContent,
} from "@/lib/actions-project-owner";
import { toast } from "sonner";
import { Upload, FileText, Trash2, Download } from "lucide-react";

interface CompanyDocument {
  id: string;
  name: string;
  type: string;
  category: string;
  size: string | null;
  createdAt: Date | string;
}

export function DocumentosClient({
  documents,
  categories,
}: {
  documents: CompanyDocument[];
  categories: string[];
}) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState(categories[0]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { toast.error("Arquivo excede 10 MB."); return; }

    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      const type = file.type.startsWith("image/") ? "IMAGE" : "PDF";
      const size = `${(file.size / 1024).toFixed(1)} KB`;
      const res = await uploadMyCompanyDocument({ name: file.name, type, category, size, base64Data: base64 });
      if (res?.error) toast.error(res.error);
      else { toast.success("Documento enviado!"); router.refresh(); }
      setUploading(false);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleDelete = async (id: string) => {
    const res = await deleteMyCompanyDocument(id);
    if (res?.error) toast.error(res.error);
    else { toast.success("Documento removido."); router.refresh(); }
  };

  const handleDownload = async (id: string) => {
    const res = await getMyCompanyDocumentContent(id);
    if (!res || res.error || (!res.base64Data && !res.downloadUrl)) { toast.error("Erro ao baixar."); return; }
    const link = document.createElement("a");
    link.href = res.downloadUrl || res.base64Data || "";
    link.download = res.name || "documento";
    if (res.downloadUrl) link.target = "_blank";
    link.click();
  };

  return (
    <div className="bg-white dark:glass-card-fintech rounded-[28px] border border-gray-200 dark:border-white/[0.03] p-6 shadow-2xl animate-fade-in-up">
      <div className="flex items-center gap-2 mb-5 border-b border-white/5 pb-3">
        <FileText size={16} className="text-[#F5C400]" />
        <h2 className="text-sm font-bold uppercase tracking-wider text-white">Documentos da Empresa</h2>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-5">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 bg-black/30 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-[#F5C400]/50"
        >
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <label className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#F5C400] to-[#DF9A00] text-black rounded-xl text-xs font-bold hover:brightness-110 transition-all cursor-pointer active:scale-95">
          <Upload size={14} />
          {uploading ? "Enviando..." : "Enviar Documento"}
          <input type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg" onChange={handleUpload} disabled={uploading} />
        </label>
      </div>

      {documents.length === 0 ? (
        <p className="text-sm text-slate-500 py-4 text-center">Nenhum documento enviado.</p>
      ) : (
        <div className="space-y-2">
          {documents.map((doc) => (
            <div key={doc.id} className="flex items-center justify-between p-3 bg-white/[0.015] border border-white/[0.04] rounded-xl hover:border-white/[0.08] transition-all">
              <div className="flex items-center gap-3 min-w-0">
                <FileText size={16} className="text-slate-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{doc.name}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {doc.category} · {doc.size || "—"} · {new Date(doc.createdAt).toLocaleDateString("pt-BR")}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => handleDownload(doc.id)} className="p-1.5 hover:bg-white/5 rounded-lg transition-colors" title="Baixar">
                  <Download size={14} className="text-slate-400" />
                </button>
                <button onClick={() => handleDelete(doc.id)} className="p-1.5 hover:bg-red-500/10 rounded-lg transition-colors" title="Excluir">
                  <Trash2 size={14} className="text-red-400" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
