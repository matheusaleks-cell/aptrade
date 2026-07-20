import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: {
    padding: 30,
    fontFamily: "Helvetica",
    backgroundColor: "#ffffff",
  },
  header: {
    textAlign: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#000000",
    paddingBottom: 8,
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 11,
    fontWeight: "bold",
  },
  headerSubtitle: {
    fontSize: 9,
    marginTop: 2,
  },
  titleBlock: {
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#94a3b8",
    padding: 6,
    marginBottom: 8,
  },
  titleBlockTitle: {
    fontSize: 9,
    fontWeight: "bold",
    textAlign: "center",
  },
  sectionBlock: {
    borderWidth: 1,
    borderColor: "#94a3b8",
    padding: 6,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 8,
    fontWeight: "bold",
    backgroundColor: "#e2e8f0",
    padding: 3,
    marginBottom: 4,
  },
  row: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#cbd5e1",
    paddingVertical: 3,
  },
  rowLabel: {
    fontSize: 7,
    width: "70%",
  },
  rowValue: {
    fontSize: 7,
    width: "30%",
    textAlign: "right",
    fontWeight: "bold",
  },
  metaField: {
    fontSize: 7,
    marginBottom: 3,
  },
  metaFieldLabel: {
    fontWeight: "bold",
  },
  footer: {
    marginTop: 15,
    fontSize: 7,
    textAlign: "center",
    color: "#64748b",
  },
});

interface Beneficiario {
  nome: string;
  cpfCnpj: string;
}

interface InformeRendimentosProps {
  anoCalendario: number;
  beneficiario: Beneficiario;
  rendimentoBruto: number;
  irRetido: number;
  rendimentoLiquido: number;
}

export function InformeRendimentosPDF({
  anoCalendario,
  beneficiario,
  rendimentoBruto,
  irRetido,
  rendimentoLiquido,
}: InformeRendimentosProps) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>COMPROVANTE DE RENDIMENTOS PAGOS E DE RETENÇÃO DE IMPOSTO DE RENDA NA FONTE</Text>
          <Text style={styles.headerSubtitle}>ANO-CALENDÁRIO DE {anoCalendario}</Text>
        </View>

        {/* 1. Fonte Pagadora */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>1. FONTE PAGADORA (FONTE RETENTORA)</Text>
          <Text style={styles.metaField}><Text style={styles.metaFieldLabel}>CNPJ: </Text>99.999.999/0001-99</Text>
          <Text style={styles.metaField}><Text style={styles.metaFieldLabel}>Nome Empresarial: </Text>APTRADE Importação S.A.</Text>
        </View>

        {/* 2. Beneficiário */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>2. BENEFICIÁRIO DO RENDIMENTO</Text>
          <Text style={styles.metaField}><Text style={styles.metaFieldLabel}>CPF/CNPJ: </Text>{beneficiario.cpfCnpj}</Text>
          <Text style={styles.metaField}><Text style={styles.metaFieldLabel}>Nome Completo: </Text>{beneficiario.nome}</Text>
        </View>

        {/* 3. Rendimentos */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>3. RENDIMENTOS TRIBUTÁVEIS, DEDUÇÕES E IMPOSTO RETIDO NA FONTE</Text>
          
          <View style={styles.row}>
            <Text style={styles.rowLabel}>01. Total de rendimentos brutos pagos no ano-calendário</Text>
            <Text style={styles.rowValue}>
              R$ {rendimentoBruto.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.rowLabel}>02. Imposto sobre a renda retido na fonte (IRRF)</Text>
            <Text style={styles.rowValue}>
              R$ {irRetido.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.rowLabel}>03. Rendimento líquido creditado / pago no ano-calendário</Text>
            <Text style={styles.rowValue}>
              R$ {rendimentoLiquido.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </Text>
          </View>
        </View>

        {/* 4. Informacoes Complementares */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>4. INFORMAÇÕES COMPLEMENTARES</Text>
          <Text style={styles.metaField}>Rendimentos decorrentes de contratos de mútuo financeiro comercial para fomento à importação de mercadorias.</Text>
          <Text style={styles.metaField}>Os valores informados acima são baseados nos aportes liquidados e nos rendimentos auferidos no período.</Text>
        </View>

        <Text style={styles.footer}>Comprovante emitido eletronicamente conforme regras da Secretaria da Receita Federal do Brasil.</Text>
      </Page>
    </Document>
  );
}
