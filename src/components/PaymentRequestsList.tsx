"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { listPaymentRequests, getPaymentPix, submitPaymentProof } from "@/lib/actions-payments";
import { formatBRL } from "@/lib/calculations";
import { StatusBadge } from "@/components/StatusBadge";
import { CreditCard, Upload, QrCode } from "lucide-react";

interface PaymentRequestItem {
  id: string;
  title: string;
  amount: number;
  status: string;
  dueDate: string | Date | null;
  notes: string | null;
}

export function PaymentRequestsList({ operationId }: { operationId: string }) {
  const [requests, setRequests] = useState<PaymentRequestItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [pixOpenId, setPixOpenId] = useState<string | null>(null);
  const [pix, setPix] = useState<{ copiaCola: string; qrCodeDataUrl: string } | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [operationId]);

  async function load() {
    setLoading(true);
    const res = await listPaymentRequests(operationId);
    setLoading(false);
    if ("error" in res) return;
    setRequests(res.data);
  }

  async function handleShowPix(id: string) {
    if (pixOpenId === id) {
      setPixOpenId(null);
      setPix(null);
      return;
    }
    const res = await getPaymentPix(id);
    if ("error" in res) {
      toast.error(res.error);
      return;
    }
    setPix(res.data);
    setPixOpenId(id);
  }

  async function handleUpload(id: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Arquivo muito grande (máx 10MB).");
      return;
    }
    setUploadingId(id);
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      const res = await submitPaymentProof({ paymentRequestId: id, fileName: file.name, base64Data: base64 });
      setUploadingId(null);
      if ("error" in res) {
        toast.error(res.error);
        return;
      }
      toast.success("Comprovante enviado! Aguarde a confirmação da APTRADE.");
      load();
    };
    reader.readAsDataURL(file);
  }

  if (!loading && (!requests || requests.length === 0)) return null;

  return (
    <div className="bg-white dark:glass-card-fintech rounded-[28px] border border-gray-200 dark:border-white/[0.03] p-6 shadow-2xl space-y-4">
      <div className="flex items-center gap-2 mb-2 border-b border-white/5 pb-3">
        <CreditCard size={14} className="text-slate-400" />
        <h2 className="text-sm font-semibold text-white">Cobranças</h2>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500 py-2 text-center">Carregando...</p>
      ) : (
        <div className="space-y-3">
          {requests!.map((r) => (
            <div key={r.id} className="p-4 rounded-2xl border border-white/[0.03] bg-white/[0.015]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-white">{r.title}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {formatBRL(r.amount)}
                    {r.dueDate ? ` · vence em ${new Date(r.dueDate).toLocaleDateString("pt-BR")}` : ""}
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </div>

              {(r.status === "PENDING" || r.status === "REJECTED") && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleShowPix(r.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 border border-white/10 hover:border-white text-slate-300 hover:text-white rounded-lg text-[11px] font-semibold transition-colors"
                  >
                    <QrCode size={12} /> {pixOpenId === r.id ? "Ocultar PIX" : "Ver PIX"}
                  </button>
                  <label className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F5C400]/10 border border-[#F5C400]/20 hover:bg-[#F5C400]/20 text-[#F5C400] rounded-lg text-[11px] font-semibold transition-colors cursor-pointer">
                    <Upload size={12} />
                    {uploadingId === r.id ? "Enviando..." : "Enviar Comprovante"}
                    <input
                      type="file"
                      accept="application/pdf,image/*"
                      className="hidden"
                      disabled={uploadingId === r.id}
                      onChange={(e) => handleUpload(r.id, e)}
                    />
                  </label>
                </div>
              )}

              {pixOpenId === r.id && pix && (
                <div className="mt-3 p-3 rounded-xl bg-black/40 border border-white/5 flex flex-col sm:flex-row items-center gap-3">
                  <img src={pix.qrCodeDataUrl} alt="QR Code PIX" className="w-28 h-28 rounded-lg bg-white p-1.5" />
                  <div className="min-w-0 flex-1 w-full">
                    <p className="text-[10px] text-slate-500 mb-1">PIX Copia e Cola</p>
                    <textarea
                      readOnly
                      value={pix.copiaCola}
                      className="w-full px-2.5 py-1.5 text-[10px] font-mono text-slate-300 bg-black/60 border border-white/5 rounded-lg h-12 focus:outline-none resize-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(pix.copiaCola);
                        toast.success("Código PIX copiado!");
                      }}
                      className="mt-2 text-[10px] text-[#F5C400] font-bold hover:underline"
                    >
                      Copiar código
                    </button>
                  </div>
                </div>
              )}

              {r.status === "REJECTED" && (
                <p className="text-[11px] text-red-400 mt-2">Comprovante recusado — envie um novo.</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
