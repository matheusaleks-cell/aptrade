"use client";

import { useMemo, useState } from "react";
import {
  Building2,
  Percent,
  Shield,
  ShieldAlert,
  Bell,
  PowerOff,
  History,
  ClipboardList,
  AlertTriangle,
  Search,
  FileStack,
  TrendingUp,
  FileSignature,
} from "lucide-react";
import { ContractTemplateForm } from "./ContractTemplateForm";
import { ConfigRulesForm } from "./ConfigRulesForm";
import { GeneralSettingsForm } from "./GeneralSettingsForm";
import { RegulatorySettingsForm } from "./RegulatorySettingsForm";
import { SecuritySettingsForm } from "./SecuritySettingsForm";
import { NotificationSettingsForm } from "./NotificationSettingsForm";
import { MaintenanceSettingsForm } from "./MaintenanceSettingsForm";
import { DocumentSettingsForm } from "./DocumentSettingsForm";
import { ConfigHistoryTable } from "./ConfigHistoryTable";
import { AuditLogTable } from "./AuditLogTable";
import { DangerZoneForm } from "./DangerZoneForm";
import { MarketTrendMappingForm } from "./MarketTrendMappingForm";
import { TwoFactorPanel } from "@/components/account/TwoFactorPanel";


type SystemConfig = {
  iiRate: number;
  pisRate: number;
  cofinsRate: number;
  icmsRate: number;
  salesTaxRate: number;
  opExRate: number;
  siscomexFixed: number;
  cvmLimit: number;
  companyName: string;
  companyCnpj: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  sessionDurationDays: number;
  maxLoginAttempts: number;
  lockoutMinutes: number;
  passwordMinLength: number;
  maintenanceMode: boolean;
  maintenanceMessage: string | null;
  notifyAdminsOnNewWithdrawal: boolean;
  notifyAdminsOnPendingInvestment: boolean;
  investorDocCategories: string;
  ownerDocCategories: string;
};

interface ConfigHistoryEntry {
  id: string;
  companyName: string;
  cvmLimit: number;
  iiRate: number;
  maintenanceMode: boolean;
  updatedByName: string | null;
  updatedByEmail: string | null;
  createdAt: Date | string;
}

interface AuditLogEntry {
  id: string;
  actorName: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string | null;
  createdAt: Date | string;
}

const tabs = [
  { key: "geral", label: "Geral", icon: Building2 },
  { key: "fiscal", label: "Fiscal", icon: Percent },
  { key: "regulatorio", label: "Regulatório", icon: Shield },
  { key: "seguranca", label: "Segurança", icon: ShieldAlert },
  { key: "notificacoes", label: "Notificações", icon: Bell },
  { key: "documentos", label: "Documentos", icon: FileStack },
  { key: "contrato", label: "Contrato", icon: FileSignature },
  { key: "mercado", label: "Radar de Mercado", icon: TrendingUp },
  { key: "manutencao", label: "Manutenção", icon: PowerOff },
  { key: "auditoria", label: "Auditoria", icon: ClipboardList },
  { key: "historico", label: "Histórico", icon: History },
  { key: "risco", label: "Zona de Risco", icon: AlertTriangle },
] as const;

type TabKey = (typeof tabs)[number]["key"];

const searchIndex: { tab: TabKey; label: string; keywords: string }[] = [
  { tab: "geral", label: "Razão Social, CNPJ, contatos de suporte", keywords: "empresa nome cnpj suporte email telefone identidade" },
  { tab: "fiscal", label: "Alíquotas de II, PIS, COFINS, ICMS, SISCOMEX", keywords: "imposto importacao pis cofins icms siscomex taxa fiscal aliquota" },
  { tab: "regulatorio", label: "Limite anual CVM 88 (investidor de varejo)", keywords: "cvm limite investidor varejo regulatorio qualificado" },
  { tab: "seguranca", label: "Duração de sessão, bloqueio por tentativas, senha", keywords: "sessao login tentativas bloqueio senha seguranca jwt token lockout" },
  { tab: "notificacoes", label: "Alertas de saque/aporte para os admins", keywords: "notificacao alerta saque aporte admin sino" },
  { tab: "documentos", label: "Categorias de documento exigidas por perfil", keywords: "documento categoria kyc homologacao investidor tomador exigido" },
  { tab: "mercado", label: "Mapeamento de categoria para Mercado Livre", keywords: "mercado livre tendencia trend categoria radar ml produto" },
  { tab: "manutencao", label: "Modo manutenção e mensagem de bloqueio", keywords: "manutencao bloqueio portal mensagem indisponivel" },
  { tab: "auditoria", label: "Log de aprovações, exclusões e decisões", keywords: "log auditoria acao aprovacao exclusao rastreio quem fez" },
  { tab: "historico", label: "Versões salvas das configurações", keywords: "historico configuracao versao quem alterou quando" },
  { tab: "risco", label: "Restaurar tudo para o padrão de fábrica", keywords: "reset restaurar padrao fabrica perigo risco danger zone" },
];

interface CategoryMappingEntry {
  id: string;
  internalCategory: string;
  mlSiteId: string;
  mlCategoryId: string;
}

export function ConfiguracoesClient({
  config,
  history,
  auditLog,
  adminTotpEnabled,
  categoryMappings,
  productCategories,
  contractTemplate,
}: {
  config: SystemConfig;
  history: ConfigHistoryEntry[];
  auditLog: AuditLogEntry[];
  adminTotpEnabled: boolean;
  categoryMappings: CategoryMappingEntry[];
  productCategories: string[];
  contractTemplate: { template: string; defaultTemplate: string; isDefault: boolean; variables: { key: string; label: string }[] };
}) {
  const [activeTab, setActiveTab] = useState<TabKey>("geral");
  const [search, setSearch] = useState("");

  const searchResults = useMemo(() => {
    if (!search.trim()) return [];
    const q = search.toLowerCase();
    return searchIndex.filter((s) => s.label.toLowerCase().includes(q) || s.keywords.includes(q));
  }, [search]);

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      <nav className="lg:w-64 shrink-0 space-y-3">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar configuração..."
            className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
          />
          {searchResults.length > 0 && (
            <div className="absolute z-10 top-full mt-1 left-0 right-0 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
              {searchResults.map((r) => (
                <button
                  key={r.tab}
                  onClick={() => {
                    setActiveTab(r.tab);
                    setSearch("");
                  }}
                  className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-gray-50 border-b border-gray-50 last:border-0"
                >
                  <span className="block font-semibold text-gray-700">{tabs.find((t) => t.key === r.tab)?.label}</span>
                  <span className="block text-gray-500 mt-0.5">{r.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible bg-white rounded-2xl border border-gray-200 p-2 shadow-sm">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? tab.key === "risco"
                      ? "bg-red-50 text-red-600 font-semibold"
                      : "bg-[#DF9A00]/10 text-[#DF9A00] font-semibold"
                    : "text-gray-500 hover:bg-gray-50 hover:text-gray-700"
                }`}
              >
                <Icon size={16} />
                {tab.label}
                {tab.key === "manutencao" && config.maintenanceMode && (
                  <span className="ml-auto w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <div className="flex-1 min-w-0">
        {activeTab === "geral" && <GeneralSettingsForm initialConfig={config} />}
        {activeTab === "fiscal" && <ConfigRulesForm initialConfig={config} />}
        {activeTab === "regulatorio" && <RegulatorySettingsForm initialConfig={config} />}
        {activeTab === "seguranca" && (
          <div className="space-y-6">
            <SecuritySettingsForm initialConfig={config} />
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
              <h3 className="text-sm font-semibold text-gray-850 mb-4">Minha Autenticação Multifator</h3>
              <TwoFactorPanel initialEnabled={adminTotpEnabled} />
            </div>
          </div>
        )}
        {activeTab === "notificacoes" && <NotificationSettingsForm initialConfig={config} />}
        {activeTab === "documentos" && <DocumentSettingsForm initialConfig={config} />}
        {activeTab === "contrato" && (
          <ContractTemplateForm
            initialTemplate={contractTemplate.template}
            defaultTemplate={contractTemplate.defaultTemplate}
            isDefault={contractTemplate.isDefault}
            variables={contractTemplate.variables}
          />
        )}
        {activeTab === "mercado" && <MarketTrendMappingForm mappings={categoryMappings} productCategories={productCategories} />}
        {activeTab === "manutencao" && <MaintenanceSettingsForm initialConfig={config} />}
        {activeTab === "auditoria" && <AuditLogTable entries={auditLog} />}
        {activeTab === "historico" && <ConfigHistoryTable history={history} />}
        {activeTab === "risco" && <DangerZoneForm />}
      </div>
    </div>
  );
}
