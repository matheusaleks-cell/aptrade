import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

// Renderiza o texto do modelo de contrato (Configurações → Contrato) já preenchido.
// Regras simples de formatação: 1ª linha = título; linhas que começam com "CLÁUSULA"
// viram subtítulo; linhas em branco separam parágrafos.

const styles = StyleSheet.create({
  page: { paddingTop: 50, paddingBottom: 60, paddingHorizontal: 55, fontFamily: "Helvetica", backgroundColor: "#ffffff" },
  title: { fontSize: 13, fontFamily: "Helvetica-Bold", color: "#0f172a", textAlign: "center", textTransform: "uppercase", marginBottom: 16 },
  clause: { fontSize: 10, fontFamily: "Helvetica-Bold", color: "#0f172a", marginTop: 12, marginBottom: 5 },
  paragraph: { fontSize: 9.5, color: "#1e293b", lineHeight: 1.6, marginBottom: 7, textAlign: "justify" },
  spacer: { height: 8 },
  footer: { position: "absolute", bottom: 25, left: 55, right: 55, fontSize: 7.5, color: "#94a3b8", flexDirection: "row", justifyContent: "space-between" },
});

export function ContratoModeloPDF({ text, reference }: { text: string; reference: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const titleIndex = lines.findIndex((l) => l.trim());

  return (
    <Document title={`Contrato ${reference}`}>
      <Page size="A4" style={styles.page}>
        {lines.map((raw, i) => {
          const line = raw.trimEnd();
          if (!line.trim()) return <View key={i} style={styles.spacer} />;
          if (i === titleIndex) return <Text key={i} style={styles.title}>{line.trim()}</Text>;
          if (/^\s*CL[ÁA]USULA\b/i.test(line)) return <Text key={i} style={styles.clause}>{line.trim()}</Text>;
          return <Text key={i} style={styles.paragraph}>{line}</Text>;
        })}
        <View style={styles.footer} fixed>
          <Text>{reference}</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
