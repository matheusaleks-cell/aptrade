"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  Briefcase,
  FileText,
  User,
  LogOut,
  Settings,
  Users,
  FolderOpen,
  Ship,
  ShieldCheck,
  ChevronDown,
  DollarSign,
  Calculator,
  FileBarChart,
  ShoppingCart,
  UserPlus,
  Truck,
  Globe,
  Bell,
  Banknote,
  Wallet,
  Handshake,
  Package,
  Factory,
  Contact,
  TrendingUp,
} from "lucide-react";

// ─── INVESTOR ──────────────────────────────────────────────────────────────
const investorLinks = [
  { href: "/investidor", label: "Dashboard", icon: LayoutDashboard },
  { href: "/investidor/oportunidades", label: "Oportunidades", icon: Globe },
  { href: "/investidor/portfolio", label: "Portfólio", icon: Briefcase },
  { href: "/investidor/mercado", label: "Radar de Mercado", icon: TrendingUp },
  { href: "/investidor/extrato", label: "Extrato", icon: FileText },
  { href: "/investidor/saques", label: "Saques", icon: DollarSign },
  { href: "/investidor/documentos", label: "Documentos", icon: ShieldCheck },
  { href: "/investidor/simulador", label: "Simulador", icon: Calculator },
  { href: "/investidor/notificacoes", label: "Notificações", icon: Bell },
  { href: "/investidor/perfil", label: "Perfil", icon: User },
];

const ownerLinks = [
  { href: "/dono-projeto", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dono-projeto/projetos", label: "Meus Projetos", icon: FolderOpen },
  { href: "/dono-projeto/vendas", label: "Vendas", icon: ShoppingCart },
  { href: "/dono-projeto/simulador", label: "Simulador", icon: Calculator },
  { href: "/dono-projeto/extrato", label: "Extrato", icon: FileText },
  { href: "/dono-projeto/saques", label: "Saques", icon: DollarSign },
  { href: "/dono-projeto/documentos", label: "Documentos", icon: ShieldCheck },
  { href: "/dono-projeto/notificacoes", label: "Notificações", icon: Bell },
  { href: "/dono-projeto/perfil", label: "Perfil", icon: User },
];

// ─── ADMIN GROUPS ───────────────────────────────────────────────────────────
// Tipos
interface NavLink {
  type: "link";
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}

interface NavSubMenu {
  type: "submenu";
  label: string;
  icon: typeof LayoutDashboard;
  children: { href: string; label: string }[];
}

interface NavGroup {
  type: "group";
  label: string;
  icon: typeof LayoutDashboard;
  items: (NavLink | NavSubMenu)[];
}

type NavItem = NavLink | NavGroup;

const adminNav: NavItem[] = [
  // Linha direta — Dashboard
  {
    type: "link",
    href: "/admin",
    label: "Dashboard",
    icon: LayoutDashboard,
  },

  // ── CAPTAÇÃO ──────────────────────────────────────────────────────────────
  {
    type: "group",
    label: "Captação",
    icon: FolderOpen,
    items: [
      { type: "link", href: "/admin/projetos", label: "Projetos", icon: FolderOpen },
      { type: "link", href: "/admin/operacoes", label: "Operações", icon: Ship },
      { type: "link", href: "/admin/simulador", label: "Simulador", icon: Calculator },
      { type: "link", href: "/admin/simulacoes", label: "Simulações", icon: FolderOpen },
      { type: "link", href: "/admin/mercado", label: "Radar de Mercado", icon: TrendingUp },
    ],
  },

  // ── PESSOAS ───────────────────────────────────────────────────────────────
  {
    type: "group",
    label: "Pessoas",
    icon: Users,
    items: [
      { type: "link", href: "/admin/usuarios", label: "Usuários", icon: Contact },
      { type: "link", href: "/admin/investidores", label: "Investidores", icon: Users },
      { type: "link", href: "/admin/tomadores", label: "Tomadores", icon: Handshake },
      { type: "link", href: "/admin/crm/funil", label: "Leads (CRM)", icon: UserPlus },
    ],
  },

  // ── OPERACIONAL ───────────────────────────────────────────────────────────
  {
    type: "group",
    label: "Operacional",
    icon: Truck,
    items: [
      { type: "link", href: "/admin/importacao/lotes", label: "Lotes de Importação", icon: Package },
      { type: "link", href: "/admin/fornecedores", label: "Fornecedores", icon: Factory },
    ],
  },

  // ── FINANCEIRO ────────────────────────────────────────────────────────────
  {
    type: "group",
    label: "Financeiro",
    icon: DollarSign,
    items: [
      { type: "link", href: "/admin/aportes", label: "Aportes", icon: Wallet },
      { type: "link", href: "/admin/saques", label: "Saques", icon: Banknote },
      { type: "link", href: "/admin/financeiro", label: "Distribuição", icon: DollarSign },
    ],
  },

  // ── SISTEMA ───────────────────────────────────────────────────────────────
  {
    type: "group",
    label: "Sistema",
    icon: Settings,
    items: [
      { type: "link", href: "/admin/relatorios", label: "Relatórios", icon: FileBarChart },
      { type: "link", href: "/admin/configuracoes", label: "Configurações", icon: Settings },
      { type: "link", href: "/admin/seguranca", label: "Segurança (2FA)", icon: ShieldCheck },
    ],
  },
];

// ─── HELPERS ───────────────────────────────────────────────────────────────
function isGroup(item: NavItem): item is NavGroup {
  return item.type === "group";
}

function isSubMenu(item: NavLink | NavSubMenu): item is NavSubMenu {
  return item.type === "submenu";
}

// ─── SIDEBAR COMPONENT ─────────────────────────────────────────────────────
interface SidebarProps {
  role: "INVESTOR" | "ADMIN" | "PROJECT_OWNER";
  userName?: string;
  email?: string;
  approved?: boolean;
}

export function Sidebar({ role, userName, email, approved }: SidebarProps) {
  const pathname = usePathname();
  const [openMenus, setOpenMenus] = useState<Set<string>>(new Set());

  function toggleMenu(key: string) {
    setOpenMenus((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  // ── Verifica se algum filho do grupo está ativo ─────────────────────────
  function isGroupActive(group: NavGroup): boolean {
    return group.items.some((item) => {
      if (isSubMenu(item)) return item.children.some((c) => pathname.startsWith(c.href));
      return pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href));
    });
  }

  // Estilo base dos links (para reutilização)
  const linkBase =
    "flex items-center gap-3 py-2.5 rounded-xl text-sm transition-all duration-200 group border-l-2";
  const linkActive =
    "bg-[#F5C400]/8 text-white border-[#F5C400] pl-3.5 pr-3.5 font-bold shadow-[0_4px_20px_-3px_rgba(245,196,0,0.06)]";
  const linkIdle =
    "text-slate-300 hover:bg-white/[0.025] hover:text-white border-transparent pl-3.5 pr-3.5";

  // ── Renderiza link simples ──────────────────────────────────────────────
  function renderLink(link: NavLink) {
    const Icon = link.icon;
    const active =
      link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);
    return (
      <Link
        key={link.href}
        href={link.href}
        className={`${linkBase} ${active ? linkActive : linkIdle}`}
      >
        <Icon size={16} className={active ? "text-white" : "text-slate-400 group-hover:text-white"} />
        <span className="tracking-wide">{link.label}</span>
      </Link>
    );
  }

  // ── Renderiza submenu (CRM dentro de Pessoas) ──────────────────────────
  function renderSubMenu(item: NavSubMenu, depth = 0) {
    const Icon = item.icon;
    const key = `sub-${item.label}`;
    const isOpen = openMenus.has(key);
    const isChildActive = item.children.some((c) => pathname.startsWith(c.href));
    return (
      <div key={key}>
        <button
          onClick={() => toggleMenu(key)}
          className={`flex items-center justify-between w-full py-2 rounded-xl text-sm transition-all group border-l-2 pl-3 pr-3 ${
            isChildActive
              ? "bg-[#F5C400]/8 text-white border-[#F5C400] font-bold"
              : "text-slate-300 hover:bg-white/[0.025] hover:text-white border-transparent"
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Icon size={15} className={isChildActive ? "text-white" : "text-slate-400 group-hover:text-white"} />
            <span className="tracking-wide">{item.label}</span>
          </span>
          <ChevronDown size={13} className={`transition-transform ${isOpen ? "rotate-180" : ""}`} />
        </button>
        {isOpen && (
          <div className="ml-5 mt-0.5 space-y-0.5">
            {item.children.map((child) => {
              const active = pathname === child.href;
              return (
                <Link
                  key={child.href}
                  href={child.href}
                  className={`block py-1.5 px-3 rounded-lg text-xs transition-all ${
                    active
                      ? "bg-white/[0.06] text-white font-semibold"
                      : "text-slate-400 hover:text-white hover:bg-white/[0.02]"
                  }`}
                >
                  {child.label}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ── Renderiza grupo colapsável ─────────────────────────────────────────
  function renderGroup(group: NavGroup) {
    const Icon = group.icon;
    const key = `group-${group.label}`;
    const isOpen = openMenus.has(key);
    const active = isGroupActive(group);

    return (
      <div key={key}>
        <button
          onClick={() => toggleMenu(key)}
          className={`flex items-center justify-between w-full py-2.5 rounded-xl text-sm transition-all group border-l-2 pl-3.5 pr-3.5 ${
            active
              ? "bg-[#F5C400]/8 text-white border-[#F5C400] font-bold"
              : "text-slate-300 hover:bg-white/[0.025] hover:text-white border-transparent"
          }`}
        >
          <span className="flex items-center gap-3">
            <Icon size={16} className={active ? "text-[#F5C400]" : "text-slate-400 group-hover:text-white"} />
            <span className="tracking-wide">{group.label}</span>
          </span>
          <ChevronDown size={14} className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
        </button>

        {isOpen && (
          <div className="ml-3 mt-1 space-y-0.5 pl-3 border-l border-white/[0.05]">
            {group.items.map((item) =>
              isSubMenu(item) ? renderSubMenu(item) : renderLink(item)
            )}
          </div>
        )}
      </div>
    );
  }

  // ── Renderiza menu do admin com grupos ──────────────────────────────────
  function renderAdminNav() {
    return adminNav.map((item) =>
      isGroup(item) ? renderGroup(item) : renderLink(item)
    );
  }

  // ── Renderiza menus do investidor / tomador (flat) ─────────────────────
  function renderFlatNav(links: typeof investorLinks) {
    return links.map((item) => {
      const Icon = item.icon;
      const homeHref = role === "INVESTOR" ? "/investidor" : "/dono-projeto";
      const active = item.href === homeHref ? pathname === homeHref : pathname.startsWith(item.href);
      return (
        <Link
          key={item.href}
          href={item.href}
          className={`${linkBase} ${active ? linkActive : linkIdle}`}
        >
          <Icon size={16} className={active ? "text-white" : "text-slate-400 group-hover:text-white"} />
          <span className="tracking-wide">{item.label}</span>
        </Link>
      );
    });
  }

  return (
    <aside
      className={`hidden md:flex w-64 text-white h-[calc(100vh-2rem)] rounded-[28px] border border-white/[0.04] shadow-[0_8px_32px_rgba(0,0,0,0.4)] flex-col sticky top-4 shrink-0 transition-all duration-300 ${
        role === "ADMIN" ? "bg-[#0b0e17]" : "bg-[#080B15]/75 backdrop-blur-2xl"
      }`}
    >
      {/* Logo */}
      <div className="p-6 border-b border-white/[0.04]">
        <div className="flex items-center gap-2.5">
          <img src="/logo.png" alt="Aptrade" className="h-8 w-auto object-contain" />
          <div className="border-l border-white/10 pl-2.5">
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
              {role === "ADMIN"
                ? "Administrador"
                : role === "PROJECT_OWNER"
                ? "Portal do Tomador"
                : "Funding Hub"}
            </p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-4 space-y-0.5 overflow-y-auto no-scrollbar">
        {role === "ADMIN"
          ? renderAdminNav()
          : renderFlatNav(role === "PROJECT_OWNER" ? ownerLinks : investorLinks)}
      </nav>

      {/* Rodapé */}
      <div className="p-4 border-t border-white/[0.04] space-y-3">
        {role !== "ADMIN" && userName && (
          <div className="p-3.5 bg-gradient-to-b from-white/[0.015] to-[#0c1022]/30 border border-white/[0.04] rounded-2xl flex items-center gap-3 transition-all duration-300 hover:bg-white/[0.03]">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#F5C400] to-[#DF9A00] flex items-center justify-center text-black text-xs font-black shadow-[0_0_10px_rgba(245,196,0,0.2)] border border-black/10 shrink-0">
              {userName.substring(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-xs font-bold text-slate-200 truncate">{userName}</span>
              <div className="flex items-center gap-1 mt-1">
                {approved ? (
                  <span className="flex items-center gap-1 text-[9px] font-semibold text-emerald-400">
                    <span className="w-1 h-1 rounded-full bg-emerald-400 shrink-0" />
                    {role === "PROJECT_OWNER" ? "Cadastro Aprovado" : "Verificado CVM"}
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[9px] font-semibold text-amber-400">
                    <span className="w-1 h-1 rounded-full bg-amber-400 animate-pulse shrink-0" />
                    {role === "PROJECT_OWNER" ? "Cadastro em Análise" : "Em análise CVM"}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        <form action="/api/logout" method="POST">
          <button
            type="submit"
            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs text-slate-300 hover:bg-red-500/10 hover:text-red-400 w-full transition-all duration-300 cursor-pointer border border-transparent font-medium group"
          >
            <LogOut size={16} className="text-slate-400 group-hover:text-red-400" />
            <span className="tracking-wider">Sair da Sessão</span>
          </button>
        </form>
      </div>
    </aside>
  );
}
