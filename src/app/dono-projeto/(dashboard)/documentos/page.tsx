import { getMyCompanyDocuments } from "@/lib/actions-project-owner";
import { DocumentosClient } from "./DocumentosClient";

export default async function ProjectOwnerDocumentosPage() {
  const res = await getMyCompanyDocuments();
  const documents = "data" in res && res.data ? res.data : [];

  return (
    <div className="space-y-6 pb-12 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-black text-white tracking-tight">Documentos</h1>
        <p className="text-sm text-slate-400 mt-1">
          Envie os documentos da empresa para conclusão do cadastro
        </p>
      </div>

      <DocumentosClient documents={documents} />
    </div>
  );
}
