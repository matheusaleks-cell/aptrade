"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, Lightbulb, Loader2, FolderPlus } from "lucide-react";
import { createProjectFull } from "@/lib/actions-project-create";
import { getActionError } from "@/lib/safe-action-client";
import { formatBRL } from "@/lib/calculations";
import { CurrencyInput } from "@/components/inputs/CurrencyInput";
import { PercentInput } from "@/components/inputs/PercentInput";
import { NcmField } from "./NcmField";
import { SelectOrCreate } from "@/components/inputs/SelectOrCreate";
import { ORIGIN_COUNTRIES } from "@/lib/catalogs";
import { QuickPersonDialog } from "@/components/QuickPersonDialog";
import { CredentialsDialog, type GeneratedCredential } from "@/components/CredentialsDialog";
import { ReturnChart } from "./ReturnChart";
import { UserPlus } from "lucide-react";

interface OwnerOption {
  id: string;
  name: string;
  email: string;
}

const STEPS = [
  {
    title: "Produto",
    guide:
      "Comece pelo produto que será importado. O nome vira o nome do projeto. O NCM é a classificação fiscal: o sistema sugere códigos a partir do nome do produto — clique numa sugestão ou digite o código, que é conferido na tabela oficial. A categoria liga o projeto ao Radar de Mercado.",
  },
  {
    title: "Tomador e investidor",
    guide:
      "Escolha a empresa dona do produto (tomador) e, se já houver, o investidor e quanto ele vai aportar. Quem não tem cadastro é cadastrado aqui mesmo, em \"Cadastrar novo\": abre a ficha e o sistema gera usuário e senha provisória. Os dois também podem ficar para depois.",
  },
  {
    title: "Captação e retorno",
    guide:
      "Defina quanto será captado com investidores e como o lucro é dividido: primeiro sai a participação da Aptrade; o restante é dividido entre investidor e tomador. Isso cria a primeira operação do projeto, em rascunho: a captação só abre quando você clicar em \"Abrir captação\" em Operações.",
  },
  {
    title: "Risco",
    guide:
      "Classifique o risco do projeto e o rating do tomador. Eles aparecem para o investidor na oportunidade e bloqueiam aportes de perfis incompatíveis. Os riscos declarados também ficam visíveis ao investidor.",
  },
  {
    title: "Revisão",
    guide: "Confira tudo antes de criar. Depois de criado, o projeto abre na página dele, onde ficam a documentação e o cadastro do tomador.",
  },
];


const inputClass =
  "w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent";
const labelClass = "block text-xs font-semibold text-gray-600 mb-1";

export function NovoProjetoWizard({
  owners: initialOwners,
  investors: initialInvestors,
  categories,
  defaultAptradePct,
}: {
  owners: OwnerOption[];
  investors: OwnerOption[];
  categories: string[];
  defaultAptradePct: number;
}) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  // Fase 1
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [ncm, setNcm] = useState("");
  const [ncmDescription, setNcmDescription] = useState("");
  const [originCountry, setOriginCountry] = useState("China");
  // Fase 2
  const [ownerId, setOwnerId] = useState("");
  const [owners, setOwners] = useState(initialOwners);
  const [investors, setInvestors] = useState(initialInvestors);
  const [investorId, setInvestorId] = useState("");
  const [investorAmount, setInvestorAmount] = useState(0);
  const [dialog, setDialog] = useState<null | "INVESTOR" | "PROJECT_OWNER">(null);
  const [credentials, setCredentials] = useState<GeneratedCredential[]>([]);
  const [marginPct, setMarginPct] = useState(0.3);
  // Fase 3
  const [totalAmount, setTotalAmount] = useState(0);
  const [minInvestment, setMinInvestment] = useState(1000);
  const [expectedMonths, setExpectedMonths] = useState(6);
  const [modality, setModality] = useState<"PROFIT_SHARE" | "FIXED">("PROFIT_SHARE");
  const [profitSplitPct, setProfitSplitPct] = useState(0.5);
  const [aptradeSharePct, setAptradeSharePct] = useState(defaultAptradePct);
  const [fixedRateMonthly, setFixedRateMonthly] = useState(0.015);
  const [payoutRule, setPayoutRule] = useState<"AT_SETTLEMENT" | "REINVEST">("AT_SETTLEMENT");
  const [maxCycles, setMaxCycles] = useState(1);
  // Fase 4
  const [riskLevel, setRiskLevel] = useState<"BAIXO" | "MEDIO" | "ALTO">("MEDIO");
  const [ownerRating, setOwnerRating] = useState<"A" | "B" | "C" | "D" | "E">("C");
  const [riskNotes, setRiskNotes] = useState(
    "Variação cambial; atraso no embarque ou no desembaraço aduaneiro; risco de não vender todo o lote no prazo estimado."
  );

  function validate(n: number): string | null {
    if (n === 1) {
      if (name.trim().length < 2) return "Informe o nome do produto.";
      if (!/^\d{4}\.\d{2}\.\d{2}$/.test(ncm)) return "Informe o NCM completo (8 dígitos).";
    }
    if (n === 2 && investorId && investorAmount <= 0) return "Informe o valor do aporte do investidor.";
    if (n === 3) {
      if (investorId && investorAmount > totalAmount) return "O aporte do investidor passa da meta de captação.";
      if (totalAmount <= 0) return "Informe a meta de captação.";
      if (minInvestment <= 0) return "Informe o aporte mínimo.";
      if (minInvestment > totalAmount) return "O aporte mínimo não pode ser maior que a meta.";
      if (expectedMonths < 1) return "Informe o prazo em meses.";
      if (modality === "FIXED" && fixedRateMonthly <= 0) return "Informe a taxa mensal.";
    }
    return null;
  }

  function next() {
    const err = validate(step);
    if (err) return toast.error(err);
    setStep((s) => Math.min(STEPS.length, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit() {
    for (const n of [1, 2, 3]) {
      const err = validate(n);
      if (err) {
        setStep(n);
        return toast.error(err);
      }
    }
    setSaving(true);
    const res = await createProjectFull({
      name: name.trim(),
      description: description.trim() || undefined,
      productCategory: productCategory.trim() || undefined,
      ncm,
      originCountry: originCountry.trim() || undefined,
      ownerId: ownerId || undefined,
      investorId: investorId || undefined,
      investorAmount: investorId ? investorAmount : undefined,
      totalAmount,
      minInvestment,
      expectedMonths,
      modality,
      profitSplitPct,
      aptradeSharePct,
      fixedRateMonthly: modality === "FIXED" ? fixedRateMonthly : undefined,
      payoutRule,
      maxCycles,
      riskLevel,
      ownerRating,
      riskNotes: riskNotes.trim() || undefined,
    });
    setSaving(false);
    const err = getActionError(res);
    if (err) return toast.error(err);
    const data = res?.data?.data;
    toast.success(`Projeto criado! Operação ${data?.operationCode ?? ""} em rascunho.`);
    if (data?.projectId) router.push(`/admin/projetos/${data.projectId}`);
  }

  const ownerName = owners.find((o) => o.id === ownerId)?.name;
  const investorName = investors.find((o) => o.id === investorId)?.name;
  const riskLabel = { BAIXO: "Baixo", MEDIO: "Médio", ALTO: "Alto" }[riskLevel];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Novo projeto</h1>
          <p className="text-sm text-gray-500 mt-1">Cadastre o projeto de importação em 5 passos.</p>
        </div>
        <Link href="/admin/projetos" className="text-sm font-semibold text-gray-500 hover:text-gray-900">
          Cancelar
        </Link>
      </div>

      {/* Passos */}
      <ol className="grid grid-cols-5 gap-2">
        {STEPS.map((s, i) => {
          const n = i + 1;
          const done = n < step;
          const current = n === step;
          return (
            <li key={s.title}>
              <button
                type="button"
                disabled={!done}
                onClick={() => setStep(n)}
                className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors ${
                  current ? "border-emerald-500 bg-emerald-50" : done ? "border-gray-200 bg-white hover:bg-gray-50 cursor-pointer" : "border-gray-200 bg-gray-50/60"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                    current ? "bg-emerald-600 text-white" : done ? "bg-emerald-100 text-emerald-700" : "bg-gray-200 text-gray-500"
                  }`}>
                    {done ? <Check size={12} /> : n}
                  </span>
                  <span className={`text-xs font-semibold truncate ${current ? "text-emerald-800" : done ? "text-gray-700" : "text-gray-400"}`}>{s.title}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
        <Lightbulb size={18} className="text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-gray-900">Passo {step} de {STEPS.length} — {STEPS[step - 1].title}</p>
          <p className="text-sm text-gray-600 mt-1 leading-relaxed">{STEPS[step - 1].guide}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        {step === 1 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className={labelClass}>Nome do produto / projeto *</label>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Bomba de vácuo industrial VR12" className={inputClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Categoria</label>
                  <SelectOrCreate
                    options={categories}
                    value={productCategory}
                    onChange={setProductCategory}
                    placeholder="Selecione a categoria"
                    createLabel="+ Cadastrar nova categoria…"
                    newPlaceholder="Nome da nova categoria"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>País de origem</label>
                  <SelectOrCreate
                    options={ORIGIN_COUNTRIES}
                    value={originCountry}
                    onChange={setOriginCountry}
                    placeholder="Selecione o país"
                    createLabel="+ Cadastrar outro país…"
                    newPlaceholder="Nome do país"
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Descrição (o investidor vê este texto)</label>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={5} placeholder="O que é o produto, fornecedor, mercado de destino e por que a oportunidade é atrativa." className={inputClass} />
              </div>
            </div>
            <NcmField
              value={ncm}
              onChange={(code, desc) => { setNcm(code); if (desc) setNcmDescription(desc); }}
              productName={name}
              inputClass={inputClass}
              labelClass={labelClass}
            />
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className={labelClass}>Tomador (empresa dona do produto)</label>
              <div className="flex gap-2">
                <select value={ownerId} onChange={(e) => setOwnerId(e.target.value)} className={inputClass}>
                  <option value="">Definir depois</option>
                  {owners.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.email})</option>)}
                </select>
                <button type="button" onClick={() => setDialog("PROJECT_OWNER")} className="shrink-0 inline-flex items-center gap-1.5 px-3 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 cursor-pointer">
                  <UserPlus size={14} /> Cadastrar novo
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <label className={labelClass}>Investidor (opcional)</label>
              <div className="flex gap-2">
                <select value={investorId} onChange={(e) => setInvestorId(e.target.value)} className={inputClass}>
                  <option value="">Sem investidor definido (captação aberta)</option>
                  {investors.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.email})</option>)}
                </select>
                <button type="button" onClick={() => setDialog("INVESTOR")} className="shrink-0 inline-flex items-center gap-1.5 px-3 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 cursor-pointer">
                  <UserPlus size={14} /> Cadastrar novo
                </button>
              </div>
              {investorId && (
                <div>
                  <label className={labelClass}>Valor que este investidor vai aportar *</label>
                  <CurrencyInput value={investorAmount} onChange={setInvestorAmount} className={inputClass} />
                  <p className="text-[11px] text-gray-400 mt-1">O aporte fica pendente até você confirmar o pagamento em Operações.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>Meta de captação *</label>
                <CurrencyInput value={totalAmount} onChange={setTotalAmount} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Aporte mínimo por investidor *</label>
                <CurrencyInput value={minInvestment} onChange={setMinInvestment} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Prazo estimado (meses) *</label>
                <input type="number" min={1} max={120} value={expectedMonths} onChange={(e) => setExpectedMonths(parseInt(e.target.value) || 0)} className={inputClass} />
              </div>
            </div>

            <div>
              <label className={labelClass}>Como o investidor é remunerado</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([
                  ["PROFIT_SHARE", "Participação no lucro", "O investidor recebe uma parte do lucro de cada ciclo de vendas."],
                  ["FIXED", "Taxa fixa", "O investidor recebe uma taxa mensal pré-definida sobre o aporte."],
                ] as const).map(([v, t, d]) => (
                  <button key={v} type="button" onClick={() => setModality(v)}
                    className={`rounded-lg border p-3 text-left cursor-pointer ${modality === v ? "border-emerald-500 bg-emerald-50" : "border-gray-200 hover:bg-gray-50"}`}>
                    <p className="text-sm font-semibold text-gray-900">{t}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{d}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className={labelClass}>Participação da Aptrade (do lucro)</label>
                <PercentInput scale="fraction" value={aptradeSharePct} onChange={setAptradeSharePct} className={inputClass} />
                <p className="text-[11px] text-gray-400 mt-1">Descontada do lucro líquido antes da divisão.</p>
              </div>
              {modality === "PROFIT_SHARE" ? (
                <div>
                  <label className={labelClass}>Parte do investidor (do que sobra)</label>
                  <PercentInput scale="fraction" value={profitSplitPct} onChange={setProfitSplitPct} className={inputClass} />
                </div>
              ) : (
                <div>
                  <label className={labelClass}>Taxa mensal *</label>
                  <PercentInput scale="fraction" value={fixedRateMonthly} onChange={setFixedRateMonthly} className={inputClass} />
                </div>
              )}
              <div>
                <label className={labelClass}>Ao fim de cada ciclo</label>
                <select value={payoutRule} onChange={(e) => setPayoutRule(e.target.value as typeof payoutRule)} className={inputClass}>
                  <option value="AT_SETTLEMENT">Pagar ao investidor (liquidar)</option>
                  <option value="REINVEST">Reinvestir automaticamente</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Número máximo de ciclos</label>
                <input type="number" min={1} max={50} value={maxCycles} onChange={(e) => setMaxCycles(parseInt(e.target.value) || 1)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Margem líquida esperada por ciclo</label>
                <PercentInput scale="fraction" value={marginPct} onChange={setMarginPct} className={inputClass} />
                <p className="text-[11px] text-gray-400 mt-1">Usada na projeção do gráfico.</p>
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4 max-w-3xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Nível de risco do projeto</label>
                <select value={riskLevel} onChange={(e) => setRiskLevel(e.target.value as typeof riskLevel)} className={inputClass}>
                  <option value="BAIXO">Baixo</option>
                  <option value="MEDIO">Médio</option>
                  <option value="ALTO">Alto</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Rating do tomador</label>
                <select value={ownerRating} onChange={(e) => setOwnerRating(e.target.value as typeof ownerRating)} className={inputClass}>
                  {["A", "B", "C", "D", "E"].map((r) => <option key={r} value={r}>{r}{r === "A" ? " (melhor)" : r === "E" ? " (pior)" : ""}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className={labelClass}>Riscos declarados (o investidor vê este texto)</label>
              <textarea value={riskNotes} onChange={(e) => setRiskNotes(e.target.value)} rows={4} className={inputClass} />
            </div>
          </div>
        )}

        {step === 5 && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4 text-sm">
            {([
              ["Produto", name],
              ["NCM", ncm ? `${ncm}${ncmDescription ? ` — ${ncmDescription}` : ""}` : "—"],
              ["Categoria", productCategory || "—"],
              ["País de origem", originCountry || "—"],
              ["Tomador", ownerName || "Definir depois"],
              ["Investidor", investorName ? `${investorName} — ${formatBRL(investorAmount)}` : "Captação aberta"],
              ["Meta de captação", formatBRL(totalAmount)],
              ["Aporte mínimo", formatBRL(minInvestment)],
              ["Prazo", `${expectedMonths} meses`],
              ["Aptrade", `${Math.round(aptradeSharePct * 100)}% do lucro`],
              ["Remuneração", modality === "FIXED" ? `Taxa fixa de ${(fixedRateMonthly * 100).toLocaleString("pt-BR")}% ao mês` : `${Math.round(profitSplitPct * 100)}% do lucro`],
              ["Fim de ciclo", payoutRule === "REINVEST" ? "Reinvestir" : "Pagar ao investidor"],
              ["Máximo de ciclos", String(maxCycles)],
              ["Risco / rating", `${riskLabel} / ${ownerRating}`],
            ] as const).map(([k, v]) => (
              <div key={k}>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">{k}</dt>
                <dd className="mt-0.5 text-gray-900">{v}</dd>
              </div>
            ))}
            {description && (
              <div className="sm:col-span-2 lg:col-span-3">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Descrição</dt>
                <dd className="mt-0.5 text-gray-700 whitespace-pre-line">{description}</dd>
              </div>
            )}
          </dl>
        )}
        {(step === 3 || step === 5) && (
          <div className="mt-6">
            <ReturnChart
              capital={totalAmount}
              investorCapital={investorId ? investorAmount : 0}
              marginPct={marginPct}
              aptradePct={aptradeSharePct}
              investorPct={profitSplitPct}
              cycles={maxCycles}
              modality={modality}
              fixedRateMonthly={fixedRateMonthly}
              months={expectedMonths}
              reinvest={payoutRule === "REINVEST"}
            />
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-600 hover:bg-gray-50 cursor-pointer ${step === 1 ? "invisible" : ""}`}
        >
          <ArrowLeft size={14} /> Voltar
        </button>
        {step < STEPS.length ? (
          <button type="button" onClick={next} className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer">
            Avançar <ArrowRight size={14} />
          </button>
        ) : (
          <button type="button" onClick={submit} disabled={saving} className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer">
            {saving ? <Loader2 size={14} className="animate-spin" /> : <FolderPlus size={14} />}
            Criar projeto
          </button>
        )}
      </div>
      {dialog && (
        <QuickPersonDialog
          role={dialog}
          onClose={() => setDialog(null)}
          onCreated={(p, cred) => {
            if (dialog === "INVESTOR") { setInvestors((l) => [...l, p]); setInvestorId(p.id); }
            else { setOwners((l) => [...l, p]); setOwnerId(p.id); }
            setDialog(null);
            setCredentials([cred]);
          }}
        />
      )}
      <CredentialsDialog credentials={credentials} onClose={() => setCredentials([])} />
    </div>
  );
}
