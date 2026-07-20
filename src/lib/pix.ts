import { createStaticPix, hasError } from "pix-utils";
import QRCode from "qrcode";

interface PixResult {
  copiaCola: string;
  qrCodeDataUrl: string;
  txid: string;
}

export async function generatePixStatic(amount: number, transactionId: string): Promise<PixResult> {
  const pixKey = process.env.COMPANY_PIX_KEY || "financeiro@aptrade.com.br";
  const receiverName = process.env.COMPANY_NAME || "APTRADE IMPORTACAO SA";

  // Formata o transactionId para ser compativel com o padrao EMV (letras, numeros, sem
  // caracteres especiais, max 25 chars).
  const cleanTxId = transactionId.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "APTRADE";

  const pix = createStaticPix({
    merchantName: receiverName
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .slice(0, 25),
    merchantCity: "SAO PAULO",
    pixKey,
    transactionAmount: amount,
    txid: cleanTxId,
  });

  if (hasError(pix)) {
    throw new Error(`Falha ao gerar cobranca PIX: ${pix.message}`);
  }

  const copiaCola = pix.toBRCode();
  const qrCodeDataUrl = await QRCode.toDataURL(copiaCola);

  return {
    copiaCola,
    qrCodeDataUrl,
    txid: cleanTxId,
  };
}
