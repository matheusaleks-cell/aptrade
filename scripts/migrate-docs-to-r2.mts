import { prisma } from "../src/lib/prisma";
import { uploadBuffer } from "../src/lib/storage";

async function main() {
  console.log("Iniciando migração de documentos base64 para Cloudflare R2...");

  // 1. Carregar documentos legados
  const documents = await prisma.document.findMany({
    where: {
      base64Data: { not: null },
      storageKey: null,
    },
  });

  console.log(`Encontrados ${documents.length} documentos pendentes para migrar.`);

  for (const doc of documents) {
    try {
      if (!doc.base64Data) continue;
      
      const storageKey = `legacy/${doc.id}-${doc.name}`;
      const mimeType = doc.type === "IMAGE" ? "image/jpeg" : "application/pdf";
      
      // Converter base64 para Buffer
      const rawBase64 = doc.base64Data.split(",")[1] || doc.base64Data;
      const buffer = Buffer.from(rawBase64, "base64");

      console.log(`Subindo: ${doc.name} (${buffer.length} bytes)...`);
      
      // Fazer upload para o R2
      await uploadBuffer(storageKey, buffer, mimeType);

      // Atualizar o banco limpando o base64
      await prisma.document.update({
        where: { id: doc.id },
        data: {
          storageKey,
          mimeType,
          base64Data: null, // Limpa o banco de dados
        },
      });

      console.log(`Migrado com sucesso: ${doc.name}`);
    } catch (err) {
      console.error(`Erro ao migrar documento ID ${doc.id}:`, err);
    }
  }

  console.log("Migração de documentos concluída!");
}

main()
  .catch((err) => {
    console.error("Erro fatal no script de migração:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
