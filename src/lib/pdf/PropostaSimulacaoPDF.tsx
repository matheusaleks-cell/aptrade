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
    fontSize: 18,
    fontWeight: "bold",
    color: "#0f172a",
    marginTop: 10,
    textAlign: "center",
  },
  section: {
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 10,
    borderRadius: 5,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#1e3a8a",
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    paddingBottom: 3,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  gridItem: {
    width: "50%",
    marginBottom: 6,
  },
  label: {
    fontSize: 8,
    color: "#64748b",
  },
  value: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#334155",
    marginTop: 2,
  },
  notes: {
    fontSize: 8,
    color: "#475569",
    lineHeight: 1.4,
  },
  footer: {
    position: "absolute",
    bottom: 40,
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

interface PropostaSimulacaoProps {
  simulationName: string;
  leadName: string;
  amount: number;
  months: number;
  estimatedReturn: number;
  monthlyRate?: number;
  projectDescription?: string;
  riskNotes?: string;
}

export function PropostaSimulacaoPDF({
  simulationName,
  leadName,
  amount,
  months,
  estimatedReturn,
  monthlyRate = 1.8,
  projectDescription,
  riskNotes,
}: PropostaSimulacaoProps) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.companyName}>APTRADE Importação S.A.</Text>
          <Text style={styles.companySub}>CNPJ: 99.999.999/0001-99 &middot; aptrade.com.br</Text>
          <Text style={styles.title}>PROPOSTA DE SIMULAÇÃO DE APORTE</Text>
        </View>

        {/* 1. Detalhes da Proposta */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>1. Identificação</Text>
          <View style={styles.grid}>
            <View style={styles.gridItem}>
              <Text style={styles.label}>Proposta / Simulação</Text>
              <Text style={styles.value}>{simulationName}</Text>
            </View>
            <View style={styles.gridItem}>
              <Text style={styles.label}>Cliente / Investidor Interessado</Text>
              <Text style={styles.value}>{leadName}</Text>
            </View>
          </View>
        </View>

        {/* 2. Parâmetros Financeiros */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>2. Condições e Projeção Financeira</Text>
          <View style={styles.grid}>
            <View style={styles.gridItem}>
              <Text style={styles.label}>Valor do Aporte Simulado</Text>
              <Text style={styles.value}>
                R$ {amount.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
            </View>
            <View style={styles.gridItem}>
              <Text style={styles.label}>Prazo Estimado</Text>
              <Text style={styles.value}>{months} meses</Text>
            </View>
            <View style={styles.gridItem}>
              <Text style={styles.label}>Taxa de Rentabilidade Projetada</Text>
              <Text style={styles.value}>{monthlyRate}% ao mês</Text>
            </View>
            <View style={styles.gridItem}>
              <Text style={styles.label}>Retorno Estimado (Bruto)</Text>
              <Text style={styles.value}>
                R$ {estimatedReturn.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
            </View>
          </View>
        </View>

        {/* 3. Descrição do Projeto / Notas */}
        {projectDescription && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>3. Detalhes da Operação Comercial</Text>
            <Text style={styles.notes}>{projectDescription}</Text>
          </View>
        )}

        {/* 4. Riscos e Notas Importantes */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>4. Declaração de Riscos e Condições</Text>
          <Text style={styles.notes}>
            {riskNotes ||
              "Esta simulação representa uma projeção financeira de rendimentos esperados com base no histórico de importações comerciais do lote selecionado. O retorno real pode variar em função de variações cambiais, despesas aduaneiras e oscilações do mercado local. A rentabilidade passada não garante resultados futuros."}
          </Text>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Esta proposta é meramente informativa e não constitui contrato de mútuo comercial de forma automática.</Text>
          <Text style={styles.footerText}>Emitido em: {new Date().toLocaleDateString("pt-BR")}</Text>
        </View>
      </Page>
    </Document>
  );
}
