"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  LayoutDashboard,
  User as UserIcon,
  FolderOpen,
  FileText,
  Wallet,
  ShieldCheck,
  LockKeyholeOpen,
  Lock,
  KeyRound,
  Trash2,
  ShieldOff,
  Monitor,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { CargoPipeline } from "@/components/CargoPipeline";
import { formatBRL } from "@/lib/calculations";
import { getActionError } from "@/lib/safe-action-client";
import { adminRevokeUserSession, adminGenerateTempPassword } from "@/lib/actions-users";
import { CredentialsDialog, type GeneratedCredential } from "@/components/CredentialsDialog";
import { unlockInvestorAccount, resetInvestorPassword, deleteInvestor } from "@/lib/actions-investors";
import { unlockProjectOwnerAccount, resetProjectOwnerPassword, deleteProjectOwner } from "@/lib/actions-project-owner";
import { resetUserTotpAdmin } from "@/lib/actions-2fa";

const TABS = [
  { key: "overview" as const, label: "Visão Geral", icon: LayoutDashboard },
  { key: "data" as const, label: "Dados", icon: UserIcon },
  { key: "projects" as const, label: "Projetos & Simulações", icon: FolderOpen },
  { key: "documents" as const, label: "Documentos & KYC", icon: FileText },
  { key: "financial" as const, label: "Financeiro", icon: Wallet },
  { key: "activity" as const, label: "Atividade & Segurança", icon: ShieldCheck },
];

export function UserProfileClient({ user }: { user: any }) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]["key"]>("overview");
  const [busy, setBusy] = useState(false);
  const [newCredentials, setNewCredentials] = useState<GeneratedCredential[]>([]);

  const isOwner = user.role === "PROJECT_OWNER";
  const isInvestor = user.role === "INVESTOR";
  const isLocked = !!(user.lockedUntil && new Date(user.lockedUntil) > new Date());

  async function handleUnlock() {
    setBusy(true);
    const res = isOwner ? await unlockProjectOwnerAccount({ id: user.id }) : await unlockInvestorAccount({ id: user.id });
    setBusy(false);
    const error = getActionError(res);
    if (error) return toast.error(error);
    toast.success("Conta desbloqueada.");
    router.refresh();
  }

  async function handleResetPassword() {
    if (!window.confirm("Gerar uma nova senha provisória? A senha atual deixa de funcionar e a pessoa terá que criar uma nova no próximo acesso.")) return;
    setBusy(true);
    const res = await adminGenerateTempPassword({ userId: user.id });
    setBusy(false);
    const error = getActionError(res);
    if (error) return toast.error(error);
    const cred = res?.data?.data;
    if (cred) setNewCredentials([cred]);
    router.refresh();
  }

  async function handleResetTotp() {
    if (!window.confirm("Desativar o 2FA deste usuário? Ele precisará reconfigurar do zero.")) return;
    setBusy(true);
    const res = await resetUserTotpAdmin({ userId: user.id });
    setBusy(false);
    const error = getActionError(res);
    if (error) return toast.error(error);
    toast.success("2FA desativado.");
    router.refresh();
  }

  async function handleDelete() {
    if (!window.confirm(`Excluir definitivamente "${user.name}"? Essa ação não pode ser desfeita.`)) return;
    setBusy(true);
    const res = isOwner ? await deleteProjectOwner({ id: user.id }) : await deleteInvestor({ id: user.id });
    setBusy(false);
    const error = getActionError(res);
    if (error) return toast.error(error);
    toast.success("Usuário excluído.");
    router.push("/admin/usuarios");
  }

  async function handleRevokeSession(sessionId: string) {
    setBusy(true);
    const res = await adminRevokeUserSession({ userId: user.id, sessionId });
    setBusy(false);
    const error = getActionError(res);
    if (error) return toast.error(error);
    toast.success("Sessão revogada.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <CredentialsDialog credentials={newCredentials} onClose={() => setNewCredentials([])} />
      {user.role !== "ADMIN" && (
        <div className="flex flex-wrap items-center gap-2">
          {isLocked && (
            <button
              onClick={handleUnlock}
              disabled={busy}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-700 rounded-lg text-xs font-medium hover:bg-amber-100 transition-colors disabled:opacity-50"
            >
              <LockKeyholeOpen size={13} /> Desbloquear Conta
            </button>
          )}
          <button
            onClick={handleResetPassword}
            disabled={busy}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-200 transition-colors disabled:opacity-50"
          >
            <KeyRound size={13} /> Resetar Senha
          </button>
          {user.totpEnabled && (
            <button
              onClick={handleResetTotp}
              disabled={busy}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-200 transition-colors disabled:opacity-50"
            >
              <ShieldOff size={13} /> Resetar 2FA
            </button>
          )}
          <button
            onClick={handleDelete}
            disabled={busy}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors disabled:opacity-50 ml-auto"
          >
            <Trash2 size={13} /> Excluir Usuário
          </button>
        </div>
      )}

      <div className="flex gap-2 border-b border-gray-200 overflow-x-auto">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                activeTab === tab.key
                  ? "border-emerald-600 text-emerald-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <Icon size={14} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "overview" && <OverviewTab user={user} isInvestor={isInvestor} isOwner={isOwner} />}
      {activeTab === "data" && <DataTab user={user} />}
      {activeTab === "projects" && <ProjectsTab user={user} isInvestor={isInvestor} isOwner={isOwner} />}
      {activeTab === "documents" && <DocumentsTab user={user} isInvestor={isInvestor} />}
      {activeTab === "financial" && <FinancialTab user={user} isInvestor={isInvestor} isOwner={isOwner} />}
      {activeTab === "activity" && (
        <ActivityTab user={user} busy={busy} onRevokeSession={handleRevokeSession} />
      )}
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <h3 className="text-sm font-semibold text-gray-700 mb-4">{title}</h3>
      {children}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <p className="text-xs font-medium text-gray-400 mb-1">{label}</p>
      <p className="text-lg font-bold text-gray-900">{value}</p>
    </div>
  );
}

function OverviewTab({ user, isInvestor, isOwner }: { user: any; isInvestor: boolean; isOwner: boolean }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {isInvestor && (
          <>
            <StatCard label="Total Investido" value={formatBRL(user.stats.totalInvested)} />
            <StatCard label="Total Recebido" value={formatBRL(user.stats.totalReceived)} />
            <StatCard label="Retorno s/ total aportado" value={`${user.stats.roi.toFixed(2)}%`} />
            <StatCard label="Projetos Ativos" value={user.stats.activeProjects} />
          </>
        )}
        {isOwner && (
          <>
            <StatCard label="Faturamento Bruto" value={formatBRL(user.stats.totalGrossRevenue)} />
            <StatCard label="Fatia Recebida" value={formatBRL(user.stats.totalCompanyShare)} />
            <StatCard label="Projetos Ativos" value={user.stats.activeProjectsCount} />
            <StatCard label="Operações em Andamento" value={user.stats.activeOpsCount} />
          </>
        )}
        {!isInvestor && !isOwner && (
          <>
            <StatCard label="Documentos" value={user.documents.length} />
            <StatCard label="Sessões Registradas" value={user.sessions.length} />
          </>
        )}
      </div>

      <Card title="Últimas Notificações">
        {user.notifications.length === 0 ? (
          <p className="text-sm text-gray-400">Nenhuma notificação registrada.</p>
        ) : (
          <ul className="space-y-2">
            {user.notifications.slice(0, 5).map((n: any) => (
              <li key={n.id} className="text-xs border-b border-gray-50 pb-2 last:border-0">
                <span className="font-semibold text-gray-700">{n.title}</span>
                <span className="text-gray-400 ml-2">{new Date(n.createdAt).toLocaleString("pt-BR")}</span>
                <p className="text-gray-500 mt-0.5">{n.message}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Atividade Recente (Auditoria)">
        {user.auditLog.length === 0 ? (
          <p className="text-sm text-gray-400">Nenhum evento de auditoria registrado.</p>
        ) : (
          <ul className="space-y-2">
            {user.auditLog.slice(0, 5).map((a: any) => (
              <li key={a.id} className="text-xs border-b border-gray-50 pb-2 last:border-0">
                <span className="font-semibold text-gray-700">{a.action}</span>
                <span className="text-gray-400 ml-2">{new Date(a.createdAt).toLocaleString("pt-BR")}</span>
                <p className="text-gray-500 mt-0.5">por {a.actorName}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function fieldRow(label: string, value: any) {
  return (
    <div key={label}>
      <p className="text-xs font-medium text-gray-400">{label}</p>
      <p className="text-sm text-gray-700 mt-0.5">{value || "—"}</p>
    </div>
  );
}

function DataTab({ user }: { user: any }) {
  return (
    <div className="space-y-6">
      <Card title="Dados Pessoais / Empresa">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {fieldRow("Nome", user.name)}
          {fieldRow("E-mail", user.email)}
          {fieldRow("Usuário de acesso", user.username)}
          {fieldRow("CPF/CNPJ", user.cpfCnpj)}
          {fieldRow("Telefone", user.phone)}
          {fieldRow("Razão Social", user.companyName)}
          {fieldRow("Nome Fantasia", user.tradeName)}
          {fieldRow("Inscrição Estadual", user.stateRegistration)}
          {fieldRow("Profissão", user.profession)}
        </div>
      </Card>
      <Card title="Endereço">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {fieldRow("CEP", user.cep)}
          {fieldRow("Logradouro", user.street)}
          {fieldRow("Número", user.addressNumber)}
          {fieldRow("Complemento", user.complement)}
          {fieldRow("Bairro", user.neighborhood)}
          {fieldRow("Cidade/UF", user.city && user.state ? `${user.city}/${user.state}` : null)}
        </div>
      </Card>
      <Card title="Dados Bancários">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {fieldRow("Banco", user.bankName)}
          {fieldRow("Agência", user.bankAgency)}
          {fieldRow("Conta", user.bankAccount)}
          {fieldRow("Chave PIX", user.pixKey)}
        </div>
      </Card>
    </div>
  );
}

function ProjectsTab({ user, isInvestor, isOwner }: { user: any; isInvestor: boolean; isOwner: boolean }) {
  return (
    <div className="space-y-6">
      {isInvestor &&
        (user.investments.length === 0 ? (
          <Card title="Projetos e Operações"><p className="text-sm text-gray-400">Nenhum aporte registrado.</p></Card>
        ) : (
          user.investments.map((inv: any) => (
            <Card key={inv.id} title={`${inv.operation.project.name} — ${inv.operation.operationCode}`}>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs text-gray-500">
                  Aporte de {formatBRL(inv.amount)} · <StatusBadge status={inv.status} />
                </p>
                <Link href={`/investidor/portfolio/${inv.operationId}`} className="text-xs text-emerald-600 hover:underline">
                  Ver operação →
                </Link>
              </div>
              <CargoPipeline lots={inv.operation.importLots} />
            </Card>
          ))
        ))}

      {isOwner &&
        (user.ownedProjects.length === 0 ? (
          <Card title="Projetos"><p className="text-sm text-gray-400">Nenhum projeto vinculado.</p></Card>
        ) : (
          user.ownedProjects.map((project: any) => (
            <Card key={project.id} title={project.name}>
              {project.operations.length === 0 ? (
                <p className="text-sm text-gray-400">Nenhuma operação nesta projeto.</p>
              ) : (
                <div className="space-y-4">
                  {project.operations.map((op: any) => (
                    <div key={op.id}>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-semibold text-gray-600">{op.operationCode}</p>
                        <StatusBadge status={op.status} />
                      </div>
                      <CargoPipeline lots={op.importLots} />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ))
        ))}

      <Card title="Propostas de Simulação">
        {user.simulationsAsInvestor.length === 0 && user.simulationsAsOwner.length === 0 ? (
          <p className="text-sm text-gray-400">Nenhuma proposta de simulação vinculada.</p>
        ) : (
          <div className="space-y-2">
            {[...user.simulationsAsInvestor, ...user.simulationsAsOwner].map((sim: any) => (
              <div key={sim.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg text-xs">
                <div>
                  <p className="font-semibold text-gray-700">{sim.name}</p>
                  <p className="text-gray-400 mt-0.5">{new Date(sim.createdAt).toLocaleDateString("pt-BR")}</p>
                </div>
                <StatusBadge status={sim.status} />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function DocumentsTab({ user, isInvestor }: { user: any; isInvestor: boolean }) {
  return (
    <div className="space-y-6">
      <Card title="Documentos">
        {user.documents.length === 0 ? (
          <p className="text-sm text-gray-400">Nenhum documento enviado.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {user.documents.map((d: any) => (
              <div key={d.id} className="p-3 bg-gray-50 rounded-lg text-xs">
                <p className="font-semibold text-gray-700">{d.name}</p>
                <p className="text-gray-400 mt-0.5">{d.category} · {d.type}</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      {isInvestor && (
        <Card title="KYC">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-gray-500">{user.kycDocuments.length} documento(s) de KYC enviados.</p>
            <Link href={`/admin/investidores/${user.id}/kyc`} className="text-xs text-emerald-600 hover:underline">
              Revisar KYC →
            </Link>
          </div>
          <div className="space-y-2">
            {user.kycDocuments.map((k: any) => (
              <div key={k.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg text-xs">
                <span className="font-semibold text-gray-700">{k.docType}</span>
                <StatusBadge status={k.status} />
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function FinancialTab({ user, isInvestor, isOwner }: { user: any; isInvestor: boolean; isOwner: boolean }) {
  return (
    <div className="space-y-6">
      {isInvestor && (
        <Card title="Aportes">
          {user.investments.length === 0 ? (
            <p className="text-sm text-gray-400">Nenhum aporte registrado.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500 text-xs">
                  <th className="text-left py-2">Operação</th>
                  <th className="text-right py-2">Valor</th>
                  <th className="text-center py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {user.investments.map((inv: any) => (
                  <tr key={inv.id} className="border-b border-gray-50">
                    <td className="py-2 text-gray-700">{inv.operation.operationCode}</td>
                    <td className="py-2 text-right font-semibold">{formatBRL(inv.amount)}</td>
                    <td className="py-2 text-center"><StatusBadge status={inv.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {isInvestor && (
        <Card title="Saques">
          {user.withdrawals.length === 0 ? (
            <p className="text-sm text-gray-400">Nenhum saque solicitado.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500 text-xs">
                  <th className="text-right py-2">Valor</th>
                  <th className="text-left py-2">Chave PIX</th>
                  <th className="text-center py-2">Status</th>
                  <th className="text-left py-2">Data</th>
                </tr>
              </thead>
              <tbody>
                {user.withdrawals.map((w: any) => (
                  <tr key={w.id} className="border-b border-gray-50">
                    <td className="py-2 text-right font-semibold">{formatBRL(w.amount)}</td>
                    <td className="py-2 text-gray-600 font-mono text-xs">{w.pixKey}</td>
                    <td className="py-2 text-center"><StatusBadge status={w.status} /></td>
                    <td className="py-2 text-gray-500 text-xs">{new Date(w.createdAt).toLocaleDateString("pt-BR")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      <Card title="Cobranças">
        {user.paymentRequests.length === 0 ? (
          <p className="text-sm text-gray-400">Nenhuma cobrança registrada.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500 text-xs">
                <th className="text-left py-2">Título</th>
                <th className="text-right py-2">Valor</th>
                <th className="text-center py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {user.paymentRequests.map((p: any) => (
                <tr key={p.id} className="border-b border-gray-50">
                  <td className="py-2 text-gray-700">{p.title}</td>
                  <td className="py-2 text-right font-semibold">{formatBRL(p.amount)}</td>
                  <td className="py-2 text-center"><StatusBadge status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

function ActivityTab({
  user,
  busy,
  onRevokeSession,
}: {
  user: any;
  busy: boolean;
  onRevokeSession: (sessionId: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard label="2FA" value={user.totpEnabled ? "Ativo" : "Inativo"} />
        <StatCard label="Tentativas de Login Falhas" value={user.failedLoginAttempts} />
        <StatCard
          label="Bloqueio"
          value={user.lockedUntil && new Date(user.lockedUntil) > new Date() ? "Bloqueado" : "Livre"}
        />
      </div>

      <Card title="Sessões de Login">
        {user.sessions.length === 0 ? (
          <p className="text-sm text-gray-400">Nenhuma sessão registrada.</p>
        ) : (
          <div className="space-y-2">
            {user.sessions.map((s: any) => (
              <div key={s.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Monitor size={14} className="text-gray-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-gray-700 truncate">{s.userAgent || "Dispositivo desconhecido"}</p>
                    <p className="text-gray-400 mt-0.5">
                      Criada em {new Date(s.createdAt).toLocaleString("pt-BR")}
                      {s.revokedAt ? ` · Revogada em ${new Date(s.revokedAt).toLocaleString("pt-BR")}` : ""}
                    </p>
                  </div>
                </div>
                {!s.revokedAt && (
                  <button
                    onClick={() => onRevokeSession(s.id)}
                    disabled={busy}
                    className="flex items-center gap-1 px-2.5 py-1 bg-red-50 text-red-600 rounded-lg text-[11px] font-medium hover:bg-red-100 transition-colors disabled:opacity-50 shrink-0"
                  >
                    <Lock size={11} /> Revogar
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Notificações">
        {user.notifications.length === 0 ? (
          <p className="text-sm text-gray-400">Nenhuma notificação registrada.</p>
        ) : (
          <ul className="space-y-2 max-h-96 overflow-y-auto">
            {user.notifications.map((n: any) => (
              <li key={n.id} className="text-xs border-b border-gray-50 pb-2 last:border-0">
                <span className="font-semibold text-gray-700">{n.title}</span>
                <span className="text-gray-400 ml-2">{new Date(n.createdAt).toLocaleString("pt-BR")}</span>
                <p className="text-gray-500 mt-0.5">{n.message}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Auditoria">
        {user.auditLog.length === 0 ? (
          <p className="text-sm text-gray-400">Nenhum evento de auditoria registrado.</p>
        ) : (
          <ul className="space-y-2 max-h-96 overflow-y-auto">
            {user.auditLog.map((a: any) => (
              <li key={a.id} className="text-xs border-b border-gray-50 pb-2 last:border-0">
                <span className="font-semibold text-gray-700">{a.action}</span>
                <span className="text-gray-400 ml-2">{new Date(a.createdAt).toLocaleString("pt-BR")}</span>
                <p className="text-gray-500 mt-0.5">por {a.actorName} ({a.entityType})</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
