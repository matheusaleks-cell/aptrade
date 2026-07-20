"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { 
  startTotpEnrollment, 
  confirmTotpEnrollment, 
  disableTotp 
} from "@/lib/actions-2fa";
import { getActionError } from "@/lib/safe-action-client";
import { toast } from "sonner";
import { 
  ShieldCheck, 
  ShieldAlert, 
  Lock, 
  Copy, 
  Check,
  QrCode,
  Smartphone
} from "lucide-react";

interface TwoFactorPanelProps {
  initialEnabled: boolean;
  redirectOnActivate?: string;
}

export function TwoFactorPanel({ initialEnabled, redirectOnActivate }: TwoFactorPanelProps) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [loading, setLoading] = useState(false);
  
  // Estados do fluxo de ativação (Enrollment)
  const [enrollData, setEnrollData] = useState<{ secret: string; qrCodeDataUrl: string } | null>(null);
  const [verificationCode, setVerificationCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [copiedCodes, setCopiedCodes] = useState(false);

  // Estados do fluxo de desativação
  const [showDisableForm, setShowDisableForm] = useState(false);
  const [disablePassword, setDisablePassword] = useState("");
  const [disableToken, setDisableToken] = useState("");

  const handleStartEnroll = async () => {
    setLoading(true);
    try {
      const res = await startTotpEnrollment();
      const err = getActionError(res);
      if (err) {
        toast.error(err);
        return;
      }
      if (res?.data?.success && res.data.data) {
        setEnrollData(res.data.data);
      }
    } catch (e) {
      toast.error("Falha ao iniciar configuração de 2FA.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verificationCode.length !== 6) {
      toast.error("O código de verificação deve ter 6 dígitos.");
      return;
    }

    setLoading(true);
    try {
      const res = await confirmTotpEnrollment({ token: verificationCode });
      const err = getActionError(res);
      if (err) {
        toast.error(err);
        return;
      }
      if (res?.data?.success && res.data.data) {
        setRecoveryCodes(res.data.data.recoveryCodes);
        setEnabled(true);
        toast.success("Autenticação 2FA ativada com sucesso!");
      }
    } catch (e) {
      toast.error("Falha ao confirmar código 2FA.");
    } finally {
      setLoading(false);
    }
  };

  const handleDisableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disablePassword || !disableToken) {
      toast.error("Senha e código de segurança são obrigatórios.");
      return;
    }

    setLoading(true);
    try {
      const res = await disableTotp({ token: disableToken, password: disablePassword });
      const err = getActionError(res);
      if (err) {
        toast.error(err);
        return;
      }
      if (res?.data?.success) {
        setEnabled(false);
        setShowDisableForm(false);
        setDisablePassword("");
        setDisableToken("");
        setEnrollData(null);
        setRecoveryCodes(null);
        toast.success("Autenticação 2FA desativada.");
      }
    } catch (e) {
      toast.error("Falha ao desativar 2FA.");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (!recoveryCodes) return;
    navigator.clipboard.writeText(recoveryCodes.join("\n"));
    setCopiedCodes(true);
    toast.success("Códigos de recuperação copiados!");
    setTimeout(() => setCopiedCodes(false), 2000);
  };

  return (
    <div className="bg-gray-50 dark:bg-[#0c1322]/20 border border-gray-200 dark:border-white/[0.03] rounded-2xl p-5 space-y-4 shadow-sm">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-white/5">
        <div className="flex items-center gap-2">
          {enabled ? (
            <ShieldCheck className="text-emerald-500 dark:text-emerald-400" size={18} />
          ) : (
            <ShieldAlert className="text-amber-500 dark:text-amber-400" size={18} />
          )}
          <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
            Autenticação de Duas Etapas (2FA)
          </h4>
        </div>
        <span className={`text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-wider ${
          enabled 
            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20" 
            : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
        }`}>
          {enabled ? "ATIVADO" : "DESATIVADO"}
        </span>
      </div>

      {/* Caso 1: 2FA Ativo & Sem exibição de códigos de recuperação pendentes */}
      {enabled && !recoveryCodes && !showDisableForm && (
        <div className="space-y-4">
          <p className="text-xs text-gray-600 dark:text-slate-400 leading-relaxed">
            Sua conta está protegida por uma camada de segurança extra. Toda vez que você entrar na plataforma, além de sua senha, precisará inserir um código de segurança de 6 dígitos gerado pelo seu dispositivo autenticador.
          </p>
          <button
            onClick={() => setShowDisableForm(true)}
            className="px-4 py-2 border border-red-500/25 bg-red-500/5 hover:bg-red-500/10 text-red-500 dark:text-red-400 hover:text-red-650 text-xs font-bold rounded-xl transition-all cursor-pointer"
          >
            Desativar 2FA
          </button>
        </div>
      )}

      {/* Caso 2: Fluxo de desativação */}
      {showDisableForm && (
        <form onSubmit={handleDisableTotp} className="space-y-4">
          <div className="bg-red-500/5 border border-red-500/10 rounded-xl p-4 space-y-3">
            <h5 className="text-xs font-bold text-red-500 dark:text-red-400 uppercase tracking-wider">Desativar Autenticação 2FA</h5>
            <p className="text-[11px] text-gray-600 dark:text-slate-400">
              Para desativar a autenticação de duas etapas, por favor confirme sua senha e digite um código do autenticador atual (ou código de recuperação).
            </p>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                  Sua Senha Atual
                </label>
                <input
                  type="password"
                  required
                  value={disablePassword}
                  onChange={(e) => setDisablePassword(e.target.value)}
                  placeholder="Digite sua senha"
                  className="w-full px-3 py-2 bg-white dark:bg-black/35 border border-gray-200 dark:border-white/10 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:border-[#F5C400]/50 transition-colors"
                />
              </div>

              <div>
                <label className="block text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                  Código 2FA / Recuperação
                </label>
                <input
                  type="text"
                  required
                  value={disableToken}
                  onChange={(e) => setDisableToken(e.target.value)}
                  placeholder="000000"
                  className="w-full px-3 py-2 bg-white dark:bg-black/35 border border-gray-200 dark:border-white/10 rounded-xl text-xs font-mono text-gray-900 dark:text-white focus:outline-none focus:border-[#F5C400]/50 transition-colors text-center"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2 bg-red-650 hover:bg-red-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-40"
              >
                {loading ? "Processando..." : "Confirmar Desativação"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDisableForm(false);
                  setDisablePassword("");
                  setDisableToken("");
                }}
                className="py-2 px-4 bg-white dark:bg-white/5 hover:bg-gray-100 dark:hover:bg-white/10 border border-gray-200 dark:border-white/10 text-gray-700 dark:text-slate-350 text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Caso 3: 2FA Desativado & Sem Setup ativo */}
      {!enabled && !enrollData && (
        <div className="space-y-4">
          <p className="text-xs text-gray-600 dark:text-slate-400 leading-relaxed">
            A autenticação de duas etapas adiciona uma camada de segurança vital contra tentativas de acessos não autorizados à sua conta, mesmo que alguém descubra a sua senha. Recomendamos fortemente a ativação.
          </p>
          <button
            onClick={handleStartEnroll}
            disabled={loading}
            className="px-4 py-2.5 bg-gradient-to-r from-[#F5C400] to-[#DF9A00] text-black text-xs font-bold rounded-xl transition-all hover:brightness-110 active:scale-[0.98] cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
          >
            <Lock size={13} /> Configurar 2FA
          </button>
        </div>
      )}

      {/* Caso 4: Configuração Iniciada (QRCode e Input de Validação) */}
      {enrollData && !recoveryCodes && (
        <div className="bg-white dark:bg-black/30 border border-gray-200 dark:border-white/5 rounded-xl p-4 space-y-4 shadow-inner">
          <div className="bg-amber-50 dark:bg-amber-500/5 border border-amber-200 dark:border-amber-500/20 p-3.5 rounded-xl space-y-1.5">
            <h6 className="text-[11px] font-bold text-amber-800 dark:text-amber-400 flex items-center gap-1.5 uppercase tracking-wider">
              <Smartphone size={13} /> Como escanear corretamente
            </h6>
            <p className="text-[10px] text-amber-700 dark:text-amber-500/80 leading-relaxed">
              <strong>Atenção:</strong> Não utilize o leitor de QR Code ou a câmera comum do seu celular. Você deve abrir um aplicativo autenticador (como <em>Google Authenticator</em>, <em>Microsoft Authenticator</em>, <em>Authy</em> ou <em>1Password</em>) e selecionar a opção <strong>"Ler código QR" de dentro do aplicativo</strong> para que a conta seja vinculada.
            </p>
          </div>

          <div className="space-y-2">
            <h5 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <QrCode size={14} className="text-[#F5C400]" /> Passo 1: Escaneie o QR Code
            </h5>
            <p className="text-[11px] text-gray-600 dark:text-slate-400 leading-relaxed">
              Abra seu aplicativo autenticador e escaneie o código abaixo. Se o seu dispositivo não possuir câmera ou você preferir configurar manualmente, insira a chave fornecida.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 py-2 bg-gray-100 dark:bg-transparent p-3 rounded-xl border border-gray-200 dark:border-transparent">
            <img src={enrollData.qrCodeDataUrl} alt="2FA QR Code" className="w-36 h-36 bg-white p-2 rounded-xl shadow-lg shrink-0 border border-gray-200" />
            <div className="space-y-2 w-full text-center sm:text-left">
              <span className="block text-[9px] font-bold text-gray-500 uppercase tracking-widest">Chave Secreta Manual</span>
              <code className="block bg-gray-150 dark:bg-black/60 border border-gray-250 dark:border-white/10 px-3 py-2 text-[10px] font-mono text-amber-700 dark:text-amber-400 rounded-lg select-all break-all text-center">
                {enrollData.secret}
              </code>
            </div>
          </div>

          <form onSubmit={handleConfirmEnroll} className="space-y-3 pt-2 border-t border-gray-200 dark:border-white/5">
            <div className="space-y-1.5">
              <h5 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">Passo 2: Confirme o Código</h5>
              <p className="text-[11px] text-gray-600 dark:text-slate-400">
                Digite o código temporário de 6 dígitos gerado pelo seu aplicativo autenticador para validar e concluir a ativação.
              </p>
            </div>
            
            <div className="flex gap-2">
              <input
                type="text"
                required
                maxLength={6}
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ""))}
                placeholder="000000"
                className="w-32 px-3 py-2 bg-white dark:bg-black/50 border border-gray-200 dark:border-white/10 rounded-xl text-center font-mono text-sm tracking-widest text-gray-900 dark:text-white focus:outline-none focus:border-[#F5C400]/50"
              />
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-40"
              >
                {loading ? "Ativando..." : "Validar e Ativar"}
              </button>
              <button
                type="button"
                onClick={() => setEnrollData(null)}
                className="py-2 px-3 bg-white dark:bg-white/5 hover:bg-gray-100 dark:hover:bg-white/10 border border-gray-200 dark:border-white/10 text-gray-600 dark:text-slate-350 text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Caso 5: Sucesso na Ativação - Exibição de Códigos de Recuperação */}
      {recoveryCodes && (
        <div className="bg-emerald-50 dark:bg-emerald-500/5 border border-emerald-200 dark:border-emerald-500/10 rounded-xl p-4 space-y-4">
          <div className="space-y-1.5 text-center">
            <h5 className="text-xs font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider">Códigos de Recuperação</h5>
            <p className="text-[11px] text-gray-700 dark:text-slate-300 leading-relaxed">
              Guarde estes códigos em local seguro. Se você perder seu dispositivo celular, esses códigos permitirão acessar sua conta. Cada código pode ser usado **uma única vez**.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 bg-white dark:bg-black/45 border border-gray-200 dark:border-white/5 p-3.5 rounded-xl font-mono text-[10px] text-gray-800 dark:text-slate-200 text-center shadow-inner">
            {recoveryCodes.map((code, idx) => (
              <div key={idx} className="py-1 px-2 bg-gray-50 dark:bg-white/5 border border-gray-150 dark:border-white/5 rounded">
                {code}
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <button
              onClick={copyToClipboard}
              className="flex-1 py-2.5 bg-white dark:bg-white/5 hover:bg-gray-100 dark:hover:bg-white/10 text-gray-850 dark:text-white border border-gray-200 dark:border-white/10 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedCodes ? <Check size={13} className="text-emerald-600 dark:text-emerald-400" /> : <Copy size={13} />}
              {copiedCodes ? "Copiado!" : "Copiar Todos"}
            </button>
            
            <button
              onClick={() => {
                setRecoveryCodes(null);
                setEnrollData(null);
                if (redirectOnActivate) {
                  router.push(redirectOnActivate);
                  router.refresh();
                }
              }}
              className="py-2.5 px-6 bg-gray-900 hover:bg-gray-850 dark:bg-[#0c1322] dark:hover:bg-emerald-500 dark:hover:text-black border border-gray-800 dark:border-[#F5C400]/25 text-white dark:text-[#F5C400] text-xs font-bold rounded-xl transition-all cursor-pointer"
            >
              Concluído
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
