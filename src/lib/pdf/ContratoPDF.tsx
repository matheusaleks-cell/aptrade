import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: {
    padding: 50,
    fontFamily: "Helvetica",
    backgroundColor: "#ffffff",
  },
  header: {
    textAlign: "center",
    marginBottom: 30,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#0f172a",
    textTransform: "uppercase",
  },
  headerSub: {
    fontSize: 9,
    color: "#64748b",
    marginTop: 4,
  },
  paragraph: {
    fontSize: 9,
    color: "#334155",
    lineHeight: 1.6,
    marginBottom: 10,
    textAlign: "justify",
  },
  bold: {
    fontWeight: "bold",
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#0f172a",
    marginTop: 15,
    marginBottom: 8,
    textTransform: "uppercase",
  },
  signBlock: {
    marginTop: 40,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  signLine: {
    width: "45%",
    borderTopWidth: 1,
    borderTopColor: "#94a3b8",
    paddingTop: 5,
    alignItems: "center",
  },
  signText: {
    fontSize: 8,
    color: "#475569",
    textAlign: "center",
  },
  footer: {
    position: "absolute",
    bottom: 40,
    left: 50,
    right: 50,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    paddingTop: 8,
    textAlign: "center",
  },
  footerText: {
    fontSize: 7,
    color: "#94a3b8",
  },
});

interface ContratoPDFProps {
  investorName: string;
  investorCpfCnpj: string;
  investorAddress?: string;
  amount: number;
  operationCode: string;
  projectName: string;
  expectedMonths: number;
  monthlyRate?: number;
}

export function ContratoPDF({
  investorName,
  investorCpfCnpj,
  investorAddress = "não cadastrado",
  amount,
  operationCode,
  projectName,
  expectedMonths,
  monthlyRate = 1.8,
}: ContratoPDFProps) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>INSTRUMENTO PARTICULAR DE CONTRATO DE MÚTUO FINANCEIRO COMERCIAL</Text>
          <Text style={styles.headerSub}>Operação: {operationCode} &middot; Empreendimento: {projectName}</Text>
        </View>

        {/* Partes */}
        <Text style={styles.sectionTitle}>DAS PARTES</Text>
        <Text style={styles.paragraph}>
          De um lado, doravante denominado <Text style={styles.bold}>MUTUANTE</Text>: {investorName}, portador(a) do CPF/CNPJ sob o nº {investorCpfCnpj}, residente e domiciliado(a) em {investorAddress}.
        </Text>
        <Text style={styles.paragraph}>
          De outro lado, doravante denominado <Text style={styles.bold}>MUTUÁRIA</Text>: APTRADE IMPORTAÇÃO S.A., pessoa jurídica de direito privado, inscrita no CNPJ sob o nº 99.999.999/0001-99, com sede na Cidade de São Paulo, Estado de São Paulo.
        </Text>

        {/* Cláusula Primeira */}
        <Text style={styles.sectionTitle}>CLÁUSULA PRIMEIRA — DO OBJETO E VALOR</Text>
        <Text style={styles.paragraph}>
          1.1. O presente instrumento tem por objeto o mútuo financeiro comercial, onde o MUTUANTE entrega à MUTUÁRIA a quantia de <Text style={styles.bold}>R$ {amount.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>, com a finalidade exclusiva de fomento e financiamento de operações comerciais de importação e comercialização de mercadorias no âmbito da operação aduaneira identificada como {operationCode}.
        </Text>

        {/* Cláusula Segunda */}
        <Text style={styles.sectionTitle}>CLÁUSULA SEGUNDA — DA REMUNERAÇÃO E PRAZO</Text>
        <Text style={styles.paragraph}>
          2.1. O prazo estimado para liquidação da operação e devolução dos recursos mutuados é de <Text style={styles.bold}>{expectedMonths} meses</Text>, contados a partir da data de confirmação do aporte financeiro.
        </Text>
        <Text style={styles.paragraph}>
          2.2. A remuneração sobre o capital aportado dar-se-á com base na taxa pactuada de <Text style={styles.bold}>{monthlyRate}% ao mês</Text>, calculada de forma pró-rata temporis sobre os dias efetivamente decorridos entre a confirmação do aporte e a sua respectiva liquidação financeira.
        </Text>

        {/* Cláusula Terceira */}
        <Text style={styles.sectionTitle}>CLÁUSULA TERCEIRA — DO VENCIMENTO E RETIRADA</Text>
        <Text style={styles.paragraph}>
          3.1. Ao término do prazo estabelecido na Cláusula Segunda ou ocorrendo a liquidação antecipada do lote de importação associado, a MUTUÁRIA disponibilizará o saldo principal acrescido dos rendimentos líquidos de impostos na conta digital do MUTUANTE junto ao Portal APTRADE.
        </Text>

        {/* Assinaturas */}
        <View style={styles.signBlock}>
          <View style={styles.signLine}>
            <Text style={styles.signText}>MUTUANTE (Investidor)</Text>
            <Text style={[styles.signText, { marginTop: 4, fontWeight: "bold" }]}>{investorName}</Text>
          </View>
          <View style={styles.signLine}>
            <Text style={styles.signText}>MUTUÁRIA (APTRADE)</Text>
            <Text style={[styles.signText, { marginTop: 4, fontWeight: "bold" }]}>Representante Legal</Text>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Instrumento particular eletrônico validado e assinado digitalmente no Portal APTRADE.</Text>
          <Text style={styles.footerText}>Emitido em: {new Date().toLocaleDateString("pt-BR")}</Text>
        </View>
      </Page>
    </Document>
  );
}
