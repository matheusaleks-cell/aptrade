"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  createPaymentRequest,
  listPaymentRequests,
  getOperationRecipients,
  confirmPaymentReceived,
  rejectPayment,
} from "@/lib/actions-payments";
import { getContractDocument } from "@/lib/actions";
import { formatBRL } from "@/lib/calculations";
import { CurrencyInput } from "@/components/inputs/CurrencyInput";
import { StatusBadge } from "@/components/StatusBadge";
import { CreditCard, Plus, CheckCircle2, XCircle, FileDown } from "lucide-react";

interface Recipient {
  id: string;
  name: string;
  role: string;
}

interface PaymentRequestItem {
  id: string;
  title: string;
  amount: number;
  status: string;
  dueDate: string | Date | null;
  createdAt: string | Date;
  requestedFor: { id: string; name: string; role: string };
  proofDocument: { id: string; name: string } | null;
}

export function PaymentRequestsPanel({ operationId }: { operationId: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [requests, setRequests] = useState<PaymentRequestItem[] | null>(null);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [saving, setSaving] = useState(false);

  const [requestedForId, setRequestedForId] = useState("");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState(0);
  const [dueDate, setDueDate] = useState("");

  async function load() {
    setLoading(true);
    const [reqRes, recRes] = await Promise.all([
      listPaymentRequests(operationId),
      getOperationRecipients(operationId),
    ]);
    setLoading(false);
    if ("error" in reqRes) {
      toast.error(reqRes.error);
      return;
    }
    setRequests(reqRes.data);
    if ("data" in recRes && recRes.data) setRecipients(recRes.data);
  }

  async function handleToggle() {
    const next = !open;
    setOpen(next);
    if (next && requests === null) await load();
  }

  async function handleCreate() {
    if (!requestedForId) {
      toast.error("Selecione o destinatário da cobrança.");
      return;
    }
    if (!title.trim() || amount <= 0) {
      toast.error("Informe título e valor válidos.");
      return;
    }
    setSaving(true);
    const res = await createPaymentRequest({
      operationId,
      requestedForId,
      title: title.trim(),
      amount,
      dueDate: dueDate || undefined,
    });
    setSaving(false);
    if ("error" in res) {
      toast.error(res.error);
      return;
    }
    toast.success("Cobrança criada e o destinatário foi notificado.");
    setTitle("");
    setAmount(0);
    setDueDate("");
    setRequestedForId("");
    await load();
  }

  async function handleConfirm(id: string) {
    const res = await confirmPaymentReceived(id);
    if ("error" in res) {
      toast.error(res.error);
      return;
    }
    toast.success("Pagamento confirmado.");
    await load();
  }

  async function handleReject(id: string) {
    const reason = window.prompt("Motivo da recusa do comprovante (opcional):") || undefined;
    const res = await rejectPayment(id, reason);
    if ("error" in res) {
      toast.error(res.error);
      return;
    }
    toast.success("Comprovante recusado. O pagador foi notificado.");
    await load();
  }

  async function handleDownloadProof(documentId: string) {
    const res = await getContractDocument(documentId);
    if ("error" in res) {
      toast.error(res.error);
      return;
    }
    const url = res.data.downloadUrl || res.data.base64Data;
    if (url) window.open(url, "_blank");
  }

  return (
    <div className="mt-4 pt-4 border-t border-gray-100">
      <button
        type="button"
        onClick={handleToggle}
        className="flex items-center gap-2 text-sm font-semibold text-gray-700 hover:text-gray-900 transition-colors"
      >
        <CreditCard size={16} />
        Cobranças {open ? "▲" : "▼"}
      </button>

      {open && (
        <div className="mt-4 space-y-4">
          <div className="p-4 bg-gray-50 rounded-lg space-y-3">
            <p className="text-xs font-semibold text-gray-600">Nova Cobrança</p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                value={requestedForId}
                onChange={(e) => setRequestedForId(e.target.value)}
                className="px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">Cobrar de...</option>
                {recipients.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.role === "PROJECT_OWNER" ? "Tomador" : "Investidor"}: {r.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Título (ex: Reforço de capital)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <CurrencyInput
                value={amount}
                onChange={setAmount}
                className="px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 w-full"
              />
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleCreate}
                disabled={saving}
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50"
              >
                <Plus size={12} />
                {saving ? "Criando..." : "Criar Cobrança"}
              </button>
            </div>
          </div>

          {loading && !requests ? (
            <p className="text-xs text-gray-400">Carregando...</p>
          ) : requests && requests.length > 0 ? (
            <div className="space-y-2">
              {requests.map((r) => (
                <div key={r.id} className="flex items-center justify-between p-3 bg-white border border-gray-100 rounded-lg text-xs">
                  <div>
                    <p className="font-semibold text-gray-800">{r.title}</p>
                    <p className="text-gray-400 mt-0.5">
                      {r.requestedFor.role === "PROJECT_OWNER" ? "Tomador" : "Investidor"}: {r.requestedFor.name} · {formatBRL(r.amount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={r.status} />
                    {r.proofDocument && (
                      <button
                        type="button"
                        onClick={() => handleDownloadProof(r.proofDocument!.id)}
                        title="Baixar comprovante"
                        className="p-1.5 hover:bg-gray-100 text-gray-500 rounded-lg transition-colors"
                      >
                        <FileDown size={14} />
                      </button>
                    )}
                    {r.status === "PROOF_SUBMITTED" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleConfirm(r.id)}
                          title="Confirmar recebimento"
                          className="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg transition-colors"
                        >
                          <CheckCircle2 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReject(r.id)}
                          title="Recusar comprovante"
                          className="p-1.5 hover:bg-red-50 text-red-600 rounded-lg transition-colors"
                        >
                          <XCircle size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-gray-400">Nenhuma cobrança registrada nesta operação.</p>
          )}
        </div>
      )}
    </div>
  );
}
