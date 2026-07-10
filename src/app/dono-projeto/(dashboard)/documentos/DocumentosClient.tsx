"use client";

import { useRouter } from "next/navigation";
import {
  uploadMyCompanyDocument,
  deleteMyCompanyDocument,
  getMyCompanyDocumentContent,
} from "@/lib/actions-project-owner";
import { DocumentUpload } from "@/components/DocumentUpload";

interface CompanyDocument {
  id: string;
  name: string;
  type: string;
  category: string;
  size: string | null;
  createdAt: Date | string;
}

export function DocumentosClient({ documents }: { documents: CompanyDocument[] }) {
  const router = useRouter();

  async function handleUpload(data: {
    name: string;
    type: string;
    category: string;
    size: string;
    base64Data: string;
  }) {
    const res = await uploadMyCompanyDocument(data);
    router.refresh();
    return res;
  }

  async function handleDelete(id: string) {
    const res = await deleteMyCompanyDocument(id);
    router.refresh();
    return res;
  }

  async function handleDownload(id: string) {
    return getMyCompanyDocumentContent(id);
  }

  return (
    <div className="p-5 rounded-2xl border border-white/[0.06] bg-white/[0.02]">
      <DocumentUpload
        documents={documents}
        categories={["Contrato Social", "Comprovante de Endereço", "Societário", "Outros"]}
        onUpload={handleUpload}
        onDelete={handleDelete}
        onDownload={handleDownload}
      />
    </div>
  );
}
