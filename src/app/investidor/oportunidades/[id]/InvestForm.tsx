"use client";

import { useState } from "react";
import { createInvestment } from "@/lib/actions";
import { formatBRL } from "@/lib/calculations";
import { getActionError } from "@/lib/safe-action-client";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Wallet, AlertTriangle, CheckCircle2 } from "lucide-react";

interface InvestFormProps {
  operationId: string;
  minInvestment: number;
  remainingCapacity: number;
  availableLimit: number;
  userApproved: boolean;
}

export function InvestForm({
  operationId,
  minInvestment,
  remainingCapacity,
  availableLimit,
  userApproved,
}: InvestFormProps) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [autoReinvest, setAutoReinvest] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [pix, setPix] = useState<{ copiaCola: string; qrCodeDataUrl: string } | null>(null);

  const numericAmount = parseFloat(amount.replace(/\D/g, "")) / 100 || 0;
  const maxAmount = Math.min(remainingCapacity, availableLimit === Infinity ? remainingCapacity : availableLimit);

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "");
    if (!raw) { setAmount(""); return; }
    const val = parseInt(raw) / 100;
    setAmount(val.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accepted || numericAmount <= 0) return;

    setLoading(true);
    let result = await createInvestment({ operationId, amount: numericAmount, autoReinvest });

    // Trata aviso de suitability bloqueante (CVM 88)
    if (result?.data && "requiresRiskWarning" in result.data && result.data.requiresRiskWarning) {
      setLoading(false);
      const confirmWarning = window.confirm(result.data.message as string);
      if (!confirmWarning) return;

      setLoading(true);
      result = await createInvestment({
        operationId,
        amount: numericAmount,
        acceptRiskWarning: true,
        autoReinvest,
      });
    }

    setLoading(false);

    const error = getActionError(result);
    if (error) {
      toast.error(error);
      return;
    }

    // A action retorna { success, data: { investmentId, pix } } no caminho de sucesso
    // (padrão do restante do código) — o PIX fica um nível abaixo de result.data.
    if (result?.data && "data" in result.data && result.data.data && "pix" in result.data.data && result.data.data.pix) {
      setPix(result.data.data.pix as { copiaCola: string; qrCodeDataUrl: string });
    }
    setSuccess(true);
    toast.success("Aporte realizado com sucesso!");
  };


  const handleCopyPix = () => {
    if (!pix) return;
    navigator.clipboard.writeText(pix.copiaCola);
    toast.success("Código PIX copiado!");
  };

  if (!userApproved) {
    return (
      <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-5 text-center">
        <AlertTriangle size={24} className="text-amber-400 mx-auto mb-3" />
        <p className="text-sm font-bold text-amber-400">Cadastro Pendente</p>
        <p className="text-xs text-slate-400 mt-1">
          Seu cadastro precisa ser aprovado (KYC) antes de realizar aportes.
        </p>
      </div>
    );
  }

  // Nenhum valor válido possível: explica o motivo em vez de mostrar um formulário impossível
  if (!success && maxAmount < minInvestment) {
    const limitedByCvm = availableLimit !== Infinity && availableLimit < minInvestment;
    return (
      <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-5 text-center">
        <AlertTriangle size={24} className="text-amber-400 mx-auto mb-3" />
        <p className="text-sm font-bold text-amber-400">
          {limitedByCvm ? "Limite anual de investimento atingido" : "Captação praticamente completa"}
        </p>
        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
          {limitedByCvm ? (
            <>
              Pela regra da CVM, investidores não qualificados podem aportar até um limite por ano.
              Seu limite disponível é de {formatBRL(Math.max(0, availableLimit))}, abaixo do aporte mínimo
              desta operação ({formatBRL(minInvestment)}). Se você é investidor qualificado, fale com a Aptrade
              para atualizar seu cadastro.
            </>
          ) : (
            <>
              Restam {formatBRL(Math.max(0, remainingCapacity))} para completar a captação, abaixo do aporte
              mínimo de {formatBRL(minInvestment)}.
            </>
          )}
        </p>
      </div>
    );
  }

  if (success) {
    return (
      <div className="bg-[#080B15]/90 border border-emerald-500/20 rounded-2xl p-6 text-center animate-fade-in space-y-4">
        <CheckCircle2 size={32} className="text-emerald-400 mx-auto" />
        <div>
          <p className="text-sm font-bold text-emerald-400">Aporte Registrado!</p>
          <p className="text-xs text-slate-400 mt-1">
            Seu investimento de {formatBRL(numericAmount)} foi pré-registrado. Pague o PIX abaixo para confirmar.
          </p>
        </div>

        {pix && (
          <div className="bg-black/40 border border-white/5 rounded-xl p-4 flex flex-col items-center space-y-3">
            <img src={pix.qrCodeDataUrl} alt="QR Code PIX" className="w-40 h-40 rounded-lg bg-white p-2" />
            
            <div className="w-full">
              <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider text-left mb-1">
                PIX Copia e Cola
              </label>
              <textarea
                readOnly
                value={pix.copiaCola}
                className="w-full px-2.5 py-1.5 text-[10px] font-mono text-slate-300 bg-black/60 border border-white/5 rounded-lg h-12 focus:outline-none resize-none"
              />
            </div>
            
            <button
              onClick={handleCopyPix}
              className="w-full py-2 bg-white/5 hover:bg-white/10 text-white border border-white/10 text-xs font-bold rounded-lg transition-colors cursor-pointer"
            >
              Copiar Código PIX
            </button>
          </div>
        )}

        <button
          onClick={() => router.push("/investidor/portfolio")}
          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
        >
          Ir para meu Portfólio
        </button>
      </div>
    );
  }


  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
          Valor do Aporte (R$)
        </label>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">R$</span>
          <input
            type="text"
            value={amount}
            onChange={handleAmountChange}
            placeholder="0,00"
            className="w-full pl-11 pr-4 py-3.5 bg-black/30 border border-white/10 rounded-xl text-white text-lg font-bold focus:outline-none focus:border-[#F5C400]/50 focus:ring-1 focus:ring-[#F5C400]/20 transition-all placeholder:text-slate-600"
          />
        </div>
        <div className="flex justify-between text-[10px] text-slate-500 mt-1.5 font-medium">
          <span>Mínimo: {formatBRL(minInvestment)}</span>
          <span>Máximo: {formatBRL(maxAmount)}</span>
        </div>
      </div>

      {numericAmount > 0 && numericAmount < minInvestment && (
        <p className="text-xs text-red-400 font-medium flex items-center gap-1">
          <AlertTriangle size={12} /> Valor abaixo do mínimo permitido.
        </p>
      )}

      {numericAmount > maxAmount && (
        <p className="text-xs text-red-400 font-medium flex items-center gap-1">
          <AlertTriangle size={12} /> Valor excede o limite disponível.
        </p>
      )}

      {/* Reinvestir ou encerrar: decidido já no aporte (pode mudar depois no portfólio) */}
      <fieldset className="space-y-2">
        <legend className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Ao fim de cada ciclo de vendas</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {([
            [false, "Receber o rendimento", "O lucro fica disponível para saque via PIX."],
            [true, "Reinvestir", "O lucro volta para a operação e aumenta o seu capital."],
          ] as const).map(([v, t, d]) => (
            <button
              key={String(v)}
              type="button"
              onClick={() => setAutoReinvest(v)}
              className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                autoReinvest === v ? "border-[#F5C400]/50 bg-[#F5C400]/10" : "border-white/10 bg-white/[0.02] hover:bg-white/[0.04]"
              }`}
            >
              <p className="text-sm font-semibold text-white">{t}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">{d}</p>
            </button>
          ))}
        </div>
        <p className="text-[11px] text-slate-500">Você pode mudar essa escolha depois, no seu portfólio.</p>
      </fieldset>

      <label className="flex items-start gap-3 cursor-pointer select-none group">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          className="sr-only peer"
        />
        <div className="w-5 h-5 rounded-md border border-white/15 bg-black/30 flex items-center justify-center shrink-0 mt-0.5 peer-checked:bg-[#F5C400]/20 peer-checked:border-[#F5C400]/40 transition-all">
          {accepted && <CheckCircle2 size={13} className="text-[#F5C400]" />}
        </div>
        <span className="text-xs text-slate-400 leading-relaxed group-hover:text-slate-300 transition-colors">
          Declaro que li e aceito os termos de investimento, estou ciente dos riscos envolvidos na operação de importação coletiva e concordo com o contrato de mútuo comercial da APTRADE Funding.
        </span>
      </label>

      <button
        type="submit"
        disabled={loading || !accepted || numericAmount < minInvestment || numericAmount > maxAmount}
        className="w-full flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-[#F5C400] to-[#DF9A00] text-black font-bold text-sm rounded-xl transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:brightness-100 cursor-pointer"
      >
        <Wallet size={16} />
        {loading ? "Processando..." : `Confirmar Aporte de ${numericAmount > 0 ? formatBRL(numericAmount) : "R$ 0,00"}`}
      </button>
    </form>
  );
}
