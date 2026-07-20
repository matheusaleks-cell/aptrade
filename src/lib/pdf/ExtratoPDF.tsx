import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontFamily: "Helvetica",
    backgroundColor: "#ffffff",
  },
  header: {
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    paddingBottom: 15,
    marginBottom: 20,
    display: "flex",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#0f172a",
  },
  subtitle: {
    fontSize: 10,
    color: "#64748b",
  },
  metaSection: {
    marginBottom: 20,
  },
  metaText: {
    fontSize: 10,
    color: "#334155",
    marginBottom: 4,
  },
  table: {
    display: "flex",
    flexDirection: "column",
    marginTop: 10,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f8fafc",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingVertical: 8,
    paddingHorizontal: 5,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    paddingVertical: 8,
    paddingHorizontal: 5,
  },
  col: {
    fontSize: 9,
    color: "#334155",
  },
  colHeader: {
    fontSize: 9,
    fontWeight: "bold",
    color: "#0f172a",
  },
  colDate: { width: "20%" },
  colDesc: { width: "40%" },
  colType: { width: "20%" },
  colValue: { width: "20%", textAlign: "right" },
  footer: {
    position: "absolute",
    bottom: 40,
    left: 40,
    right: 40,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    paddingTop: 10,
    display: "flex",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  footerText: {
    fontSize: 8,
    color: "#94a3b8",
  },
});

interface Transaction {
  date: string;
  description: string;
  type: string;
  amount: number;
}

interface ExtratoPDFProps {
  userName: string;
  userEmail: string;
  transactions: Transaction[];
  periodo: string;
}

export function ExtratoPDF({ userName, userEmail, transactions, periodo }: ExtratoPDFProps) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>APTRADE</Text>
            <Text style={styles.subtitle}>Importação & Investimentos S.A.</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.subtitle}>Extrato Financeiro</Text>
            <Text style={styles.subtitle}>Período: {periodo}</Text>
          </View>
        </View>

        {/* Meta */}
        <View style={styles.metaSection}>
          <Text style={styles.metaText}>Investidor: {userName}</Text>
          <Text style={styles.metaText}>E-mail: {userEmail}</Text>
          <Text style={styles.metaText}>Data de Emissão: {new Date().toLocaleDateString("pt-BR")}</Text>
        </View>

        {/* Tabela de Transações */}
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={[styles.colHeader, styles.colDate]}>Data</Text>
            <Text style={[styles.colHeader, styles.colDesc]}>Descrição</Text>
            <Text style={[styles.colHeader, styles.colType]}>Tipo</Text>
            <Text style={[styles.colHeader, styles.colValue]}>Valor</Text>
          </View>

          {transactions.map((tx, idx) => (
            <View key={idx} style={styles.tableRow}>
              <Text style={[styles.col, styles.colDate]}>{tx.date}</Text>
              <Text style={[styles.col, styles.colDesc]}>{tx.description}</Text>
              <Text style={[styles.col, styles.colType]}>{tx.type}</Text>
              <Text style={[styles.col, styles.colValue]}>
                R$ {tx.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
            </View>
          ))}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Documento emitido eletronicamente via Portal APTRADE.</Text>
          <Text style={styles.footerText}>Página 1 de 1</Text>
        </View>
      </Page>
    </Document>
  );
}
