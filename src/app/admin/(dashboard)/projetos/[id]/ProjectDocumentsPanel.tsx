"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  FileText, Upload, Download, Trash2, Loader2, FileSignature, CheckCircle2, Circle, FolderCheck, Settings2,
} from "lucide-react";
import {
  listProjectDocuments, uploadProjectDocument, getProjectDocumentFile, deleteProjectDocument, generateProjectContract,
} from "@/lib/actions-project-docs";
import { getActionError } from "@/lib/safe-action-client";
import { PROJECT_DOC_GROUPS, REQUIRED_PHASE_LABEL, type ProjectDocType } from "@/lib/project-documents";

interface DocRow {
  id: string;
  name: string;
  category: string;
  size: string | null;
  mimeType: string | null;
  createdAt: string | Date;
}
interface InvestmentOpt {
  id: string;
  label: string;
  hasContract: boolean;
}

export function ProjectDocumentsPanel({ projectId }: { projectId: string }) {
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [investments, setInvestments] = useState<InvestmentOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [contractFor, setContractFor] = useState("");

  const load = useCallback(async () => {
    const res = await listProjectDocuments(projectId);
    if ("error" in res && res.error) toast.error(res.error);
    else if ("data" in res && res.data) {
      setDocs(res.data.documents as DocRow[]);
      setInvestments(res.data.investments);
    }
    setLoading(false);
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const total = PROJECT_DOC_GROUPS.reduce((n, g) => n + g.types.length, 0);
  const done = PROJECT_DOC_GROUPS.reduce((n, g) => n + g.types.filter((t) => docs.some((d) => d.category === t.key)).length, 0);

  async function handleUpload(type: ProjectDocType, file: File) {
    if (file.size > 15 * 1024 * 1024) return toast.error("Arquivo maior que 15 MB.");
    setBusy(`up:${type.key}`);
    const base64Data = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });
    const res = await uploadProjectDocument({ projectId, category: type.key, fileName: file.name, mimeType: file.type, base64Data });
    setBusy(null);
    if (res?.error) return toast.error(res.error);
    toast.success(`${type.label}: arquivo anexado.`);
    load();
  }

  async function handleOpen(doc: DocRow) {
    setBusy(`dl:${doc.id}`);
    const res = await getProjectDocumentFile(doc.id);
    setBusy(null);
    if ("error" in res && res.error) return toast.error(res.error);
    if (!("data" in res) || !res.data) return;
    const bytes = Uint8Array.from(atob(res.data.base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: res.data.mimeType }));
    const a = document.createElement("a");
    a.href = url;
    if (res.data.mimeType === "application/pdf" || res.data.mimeType.startsWith("image/")) a.target = "_blank";
    else a.download = res.data.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  async function handleDelete(doc: DocRow) {
    if (!window.confirm(`Excluir "${doc.name}"? Esta ação não pode ser desfeita.`)) return;
    setBusy(`del:${doc.id}`);
    const res = await deleteProjectDocument({ documentId: doc.id });
    setBusy(null);
    const err = getActionError(res);
    if (err) return toast.error(err);
    toast.success("Documento excluído.");
    load();
  }

  async function handleGenerateContract() {
    setBusy("gen");
    const res = await generateProjectContract({ projectId, investmentId: contractFor || undefined });
    setBusy(null);
    const err = getActionError(res);
    if (err) return toast.error(err);
    toast.success(contractFor ? "Contrato gerado e liberado para o investidor assinar." : "Contrato gerado.");
    load();
  }

  return (
    <section id="documentacao" className="bg-white rounded-xl border border-gray-200 p-6 scroll-mt-24">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <FolderCheck size={18} />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900">Documentação</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Contrato, comprovantes e toda a documentação da importação deste projeto.
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold text-gray-700">{done} de {total} tipos com arquivo</p>
          <div className="mt-1.5 h-1.5 w-40 rounded-full bg-gray-100 overflow-hidden">
            <div className="h-full bg-emerald-500 transition-all" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
          </div>
        </div>
      </div>

      {/* Geração do contrato pelo modelo */}
      <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[240px]">
            <label className="block text-xs font-semibold text-gray-700 mb-1">Gerar contrato pelo modelo</label>
            <select
              value={contractFor}
              onChange={(e) => setContractFor(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">Contrato geral do projeto (sem investidor específico)</option>
              {investments.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.label}{inv.hasContract ? " · já tem contrato" : ""}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleGenerateContract}
            disabled={busy === "gen"}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-900 text-white text-sm font-semibold hover:bg-black disabled:opacity-50 cursor-pointer"
          >
            {busy === "gen" ? <Loader2 size={14} className="animate-spin" /> : <FileSignature size={14} />}
            Gerar contrato
          </button>
        </div>
        <p className="text-[11px] text-gray-500 mt-2">
          Usa o texto de{" "}
          <Link href="/admin/configuracoes" className="font-semibold text-amber-800 hover:underline inline-flex items-center gap-0.5">
            <Settings2 size={11} /> Configurações → Contrato
          </Link>
          . Gerado para um aporte, o contrato fica disponível para o investidor assinar no portfólio. Prefere usar um
          contrato próprio? Anexe o PDF em &quot;Contrato&quot; abaixo.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-gray-400 py-6 text-center">Carregando documentos...</p>
      ) : (
        <div className="space-y-6">
          {PROJECT_DOC_GROUPS.map((group) => (
            <div key={group.id}>
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">{group.title}</h3>
              <div className="divide-y divide-gray-100 rounded-xl border border-gray-200">
                {group.types.map((type) => {
                  const files = docs.filter((d) => d.category === type.key);
                  return (
                    <div key={type.key} className="p-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          {files.length ? (
                            <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                          ) : (
                            <Circle size={16} className="text-gray-300 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-gray-800">{type.label}</p>
                            {type.hint && <p className="text-[11px] text-gray-400">{type.hint}</p>}
                            {type.requiredFor && (
                              <p className={`text-[11px] font-semibold ${files.length ? "text-emerald-600" : "text-amber-600"}`}>
                                {REQUIRED_PHASE_LABEL[type.requiredFor]}
                              </p>
                            )}
                          </div>
                        </div>
                        <UploadButton
                          busy={busy === `up:${type.key}`}
                          onFile={(f) => handleUpload(type, f)}
                        />
                      </div>
                      {files.length > 0 && (
                        <ul className="mt-2 ml-6 space-y-1">
                          {files.map((doc) => (
                            <li key={doc.id} className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-1.5">
                              <span className="flex items-center gap-2 min-w-0 text-xs text-gray-700">
                                <FileText size={13} className="text-gray-400 shrink-0" />
                                <span className="truncate">{doc.name}</span>
                                <span className="text-gray-400 shrink-0">
                                  {doc.size ? `${doc.size} · ` : ""}{new Date(doc.createdAt).toLocaleDateString("pt-BR")}
                                </span>
                              </span>
                              <span className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleOpen(doc)}
                                  disabled={busy === `dl:${doc.id}`}
                                  title="Abrir / baixar"
                                  className="p-1.5 rounded-md text-gray-500 hover:bg-white hover:text-gray-900 cursor-pointer"
                                >
                                  {busy === `dl:${doc.id}` ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(doc)}
                                  disabled={busy === `del:${doc.id}`}
                                  title="Excluir"
                                  className="p-1.5 rounded-md text-gray-400 hover:bg-white hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function UploadButton({ busy, onFile }: { busy: boolean; onFile: (f: File) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        className="hidden"
        accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.doc,.docx,.xml,.zip"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        disabled={busy}
        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
      >
        {busy ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
        Anexar
      </button>
    </>
  );
}
