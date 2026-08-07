import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontFamily: "Helvetica",
    backgroundColor: "#ffffff",
  },
  header: {
    borderBottomWidth: 2,
    borderBottomColor: "#1e3a8a",
    paddingBottom: 15,
    marginBottom: 20,
  },
  companyName: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#1e3a8a",
  },
  companySub: {
    fontSize: 8,
    color: "#64748b",
  },
  title: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#0f172a",
    marginTop: 10,
  },
  description: {
    fontSize: 9,
    color: "#475569",
    marginBottom: 15,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 15,
  },
  card: {
    width: "50%",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 5,
    padding: 10,
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 8,
    fontWeight: "bold",
    color: "#64748b",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  cardValue: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#0f172a",
  },
  cardValueHighlight: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#b45309",
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#1e3a8a",
    marginBottom: 8,
  },
  table: {
    display: "flex",
    flexDirection: "column",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingVertical: 6,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    paddingVertical: 6,
  },
  col: {
    fontSize: 7,
    color: "#334155",
    paddingHorizontal: 3,
  },
  colHeader: {
    fontSize: 7,
    fontWeight: "bold",
    color: "#0f172a",
    paddingHorizontal: 3,
  },
  colBatch: { width: "10%" },
  colUnits: { width: "10%", textAlign: "right" },
  colCapital: { width: "16%", textAlign: "right" },
  colCost: { width: "16%", textAlign: "right" },
  colRevenue: { width: "16%", textAlign: "right" },
  colProfit: { width: "16%", textAlign: "right" },
  colShare: { width: "16%", textAlign: "right", color: "#b45309", fontWeight: "bold" },
  notes: {
    fontSize: 8,
    color: "#475569",
    lineHeight: 1.4,
    marginTop: 15,
  },
  footer: {
    position: "absolute",
    bottom: 30,
    left: 40,
    right: 40,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    paddingTop: 10,
    textAlign: "center",
  },
  footerText: {
    fontSize: 8,
    color: "#94a3b8",
  },
});

function brl(v: number) {
  return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface BatchRow {
  batch: number;
  maxUnits: number;
  capital: number;
  totalImportCost: number;
  grossRevenue: number;
  netProfit: number;
  investorShare: number;
  companyShare: number;
  nextCapital: number;
}

interface PropostaSimulacaoProps {
  simulationName: string;
  description?: string | null;
  riskNotes?: string | null;
  perspective: "INVESTOR" | "OWNER";
  initialCapital: number;
  finalCapital: number;
  totalNetProfit: number;
  totalInvestorShare: number;
  totalCompanyShare: number;
  batches: BatchRow[];
  createdAt: string;
  companyName?: string;
}

export function PropostaSimulacaoPDF({
  simulationName,
  description,
  riskNotes,
  perspective,
  initialCapital,
  finalCapital,
  totalNetProfit,
  totalInvestorShare,
  totalCompanyShare,
  batches,
  createdAt,
  companyName = "APTRADE Importação S.A.",
}: PropostaSimulacaoProps) {
  const isOwner = perspective === "OWNER";
  const yourShare = isOwner ? totalCompanyShare : totalInvestorShare;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.companyName}>APTRADE</Text>
          <Text style={styles.companySub}>{companyName} &middot; aptrade.com.br</Text>
          <Text style={styles.title}>
            {isOwner ? "Proposta de Estruturação e Escalamento de Projeto" : "Proposta de Simulação de Aporte"}
          </Text>
        </View>

        <Text style={styles.title}>{simulationName}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}

        <View style={styles.grid}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Capital Requerido</Text>
            <Text style={styles.cardValue}>{brl(initialCapital)}</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Capital Final Projetado</Text>
            <Text style={styles.cardValue}>{brl(finalCapital)}</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{isOwner ? "Sua Fatia de Retorno (Tomador)" : "Sua Fatia de Retorno Total"}</Text>
            <Text style={styles.cardValueHighlight}>{brl(yourShare)}</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Margem Total Projetada</Text>
            <Text style={styles.cardValue}>{brl(totalNetProfit)}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Projeção Detalhada por Lotes</Text>
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={[styles.colHeader, styles.colBatch]}>Lote</Text>
            <Text style={[styles.colHeader, styles.colUnits]}>Qtd Máx</Text>
            <Text style={[styles.colHeader, styles.colCapital]}>Capital Inicial</Text>
            <Text style={[styles.colHeader, styles.colCost]}>Custo Importação</Text>
            <Text style={[styles.colHeader, styles.colRevenue]}>Faturamento</Text>
            <Text style={[styles.colHeader, styles.colProfit]}>Lucro Líquido</Text>
            <Text style={[styles.colHeader, styles.colShare]}>{isOwner ? "Split Tomador" : "Split Investidor"}</Text>
          </View>
          {batches.map((r) => (
            <View key={r.batch} style={styles.tableRow}>
              <Text style={[styles.col, styles.colBatch]}>Lote {r.batch}</Text>
              <Text style={[styles.col, styles.colUnits]}>{r.maxUnits} un</Text>
              <Text style={[styles.col, styles.colCapital]}>{brl(r.capital)}</Text>
              <Text style={[styles.col, styles.colCost]}>{brl(r.totalImportCost)}</Text>
              <Text style={[styles.col, styles.colRevenue]}>{brl(r.grossRevenue)}</Text>
              <Text style={[styles.col, styles.colProfit]}>{brl(r.netProfit)}</Text>
              <Text style={styles.colShare}>{brl(isOwner ? r.companyShare : r.investorShare)}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.notes}>
          {riskNotes ||
            "Esta simulação representa uma projeção financeira de rendimentos esperados com base no histórico de importações comerciais do lote selecionado. O retorno real pode variar em função de variações cambiais, despesas aduaneiras e oscilações do mercado local. A rentabilidade passada não garante resultados futuros."}
        </Text>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Esta proposta é meramente informativa e não constitui contrato de mútuo comercial de forma automática.</Text>
          <Text style={styles.footerText}>Proposta oficial gerada em {createdAt}</Text>
        </View>
      </Page>
    </Document>
  );
}
