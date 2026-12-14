import React from "react";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { ExtratoPDF } from "./ExtratoPDF";
import { InformeRendimentosPDF } from "./InformeRendimentosPDF";
import { PropostaSimulacaoPDF } from "./PropostaSimulacaoPDF";
import { ContratoPDF } from "./ContratoPDF";
import { ContratoModeloPDF } from "./ContratoModeloPDF";

// Cada template (*PDF) renderiza um <Document> como raiz, mas o tipo de retorno da
// função React nao e conhecido estaticamente pelo `renderToBuffer` (que so aceita
// ReactElement<DocumentProps>) — o cast abaixo e seguro pois os 4 templates sempre
// retornam <Document>...</Document>.
function asDocumentElement(element: React.ReactElement): React.ReactElement<DocumentProps> {
  return element as unknown as React.ReactElement<DocumentProps>;
}

export async function generateExtratoPdfBuffer(props: React.ComponentProps<typeof ExtratoPDF>): Promise<Buffer> {
  return (await renderToBuffer(asDocumentElement(React.createElement(ExtratoPDF, props)))) as Buffer;
}

export async function generateInformePdfBuffer(props: React.ComponentProps<typeof InformeRendimentosPDF>): Promise<Buffer> {
  return (await renderToBuffer(asDocumentElement(React.createElement(InformeRendimentosPDF, props)))) as Buffer;
}

export async function generateSimulacaoPdfBuffer(props: React.ComponentProps<typeof PropostaSimulacaoPDF>): Promise<Buffer> {
  return (await renderToBuffer(asDocumentElement(React.createElement(PropostaSimulacaoPDF, props)))) as Buffer;
}

export async function generateContratoPdfBuffer(props: React.ComponentProps<typeof ContratoPDF>): Promise<Buffer> {
  return (await renderToBuffer(asDocumentElement(React.createElement(ContratoPDF, props)))) as Buffer;
}

export async function generateContratoModeloPdfBuffer(props: React.ComponentProps<typeof ContratoModeloPDF>): Promise<Buffer> {
  return (await renderToBuffer(asDocumentElement(React.createElement(ContratoModeloPDF, props)))) as Buffer;
}
