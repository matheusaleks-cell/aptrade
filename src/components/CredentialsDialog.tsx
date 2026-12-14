"use client";

import { useState } from "react";
import { KeyRound, Copy, Check, X } from "lucide-react";
import { toast } from "sonner";

export interface GeneratedCredential {
  role: string;
  name: string;
  username: string;
  tempPassword: string;
}

/**
 * Mostra, uma única vez, o usuário e a senha provisória gerados para novos cadastros.
 * A senha não fica salva em texto em lugar nenhum — se fechar, só resetando a senha.
 */
export function CredentialsDialog({
  credentials,
  onClose,
}: {
  credentials: GeneratedCredential[];
  onClose: () => void;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  if (credentials.length === 0) return null;

  const loginUrl = typeof window !== "undefined" ? `${window.location.origin}/login` : "/login";

  function copy(key: string, text: string) {
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(key);
        setTimeout(() => setCopied(null), 1500);
      },
      () => toast.error("Não foi possível copiar.")
    );
  }

  function messageFor(c: GeneratedCredential) {
    return `Olá! Seu acesso à plataforma Aptrade:\n\nEndereço: ${loginUrl}\nUsuário: ${c.username}\nSenha provisória: ${c.tempPassword}\n\nNo primeiro acesso você vai criar sua senha definitiva.`;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <KeyRound size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">Acessos criados</h2>
              <p className="text-xs text-gray-500">Repasse para cada pessoa. A senha é provisória e será trocada no primeiro acesso.</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <div className="space-y-3 p-5">
          {credentials.map((c, i) => (
            <div key={i} className="rounded-xl border border-gray-200 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{c.role}</p>
              <p className="text-sm font-semibold text-gray-900 mb-3">{c.name}</p>
              <dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 text-sm">
                <dt className="text-gray-500">Usuário</dt>
                <dd className="font-mono font-semibold text-gray-900">{c.username}</dd>
                <button onClick={() => copy(`u${i}`, c.username)} className="p-1 text-gray-400 hover:text-gray-800 cursor-pointer" aria-label="Copiar usuário">
                  {copied === `u${i}` ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                </button>
                <dt className="text-gray-500">Senha</dt>
                <dd className="font-mono font-semibold text-gray-900">{c.tempPassword}</dd>
                <button onClick={() => copy(`p${i}`, c.tempPassword)} className="p-1 text-gray-400 hover:text-gray-800 cursor-pointer" aria-label="Copiar senha">
                  {copied === `p${i}` ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                </button>
              </dl>
              <button
                onClick={() => copy(`m${i}`, messageFor(c))}
                className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                {copied === `m${i}` ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                Copiar mensagem para enviar (WhatsApp / e-mail)
              </button>
            </div>
          ))}
          <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
            Anote ou copie agora: por segurança, a senha não fica visível depois. Se perder, use &quot;Resetar senha&quot; na ficha do usuário.
          </p>
        </div>

        <div className="flex justify-end border-t border-gray-100 p-4">
          <button onClick={onClose} className="px-5 py-2 rounded-lg bg-gray-900 text-white text-sm font-semibold hover:bg-black cursor-pointer">
            Já anotei
          </button>
        </div>
      </div>
    </div>
  );
}
