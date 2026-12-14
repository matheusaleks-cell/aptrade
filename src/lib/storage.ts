import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { mkdir, writeFile, readFile, unlink } from "fs/promises";
import path from "path";

const r2 = new S3Client({
  region: "auto",
  endpoint: `https://${process.env.R2_ACCOUNT_ID || "mock-account-id"}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID || "mock-access-key",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || "mock-secret-key",
  },
});

const BUCKET = process.env.R2_BUCKET || "mock-bucket";

// Sem credenciais reais de R2 (dev local), os documentos sao persistidos num diretorio
// local (.local-storage, fora do controle de versao) e servidos pela rota
// /api/mock-download. Isso mantem o fluxo de upload/download real e testavel em
// desenvolvimento, sem exigir uma conta na Cloudflare.
// STORAGE_LOCAL=1 força o armazenamento em disco (ex.: rodar `npm start` localmente sem R2).
// Nunca definir em produção real: os arquivos ficariam no disco efêmero do servidor.
const isMockMode = () =>
  process.env.STORAGE_LOCAL === "1" || (!process.env.R2_ACCESS_KEY_ID && process.env.NODE_ENV !== "production");

const LOCAL_STORAGE_ROOT = path.resolve(process.cwd(), ".local-storage");

function localPathFor(key: string): string {
  // O storageKey e sempre gerado internamente (nunca vem direto do usuario) no formato
  // "entidade/id/arquivo", mas normalizamos para impedir path traversal por seguranca.
  const safeKey = key.split("/").map((segment) => segment.replace(/[^a-zA-Z0-9._-]/g, "_")).join("/");
  return path.join(LOCAL_STORAGE_ROOT, safeKey);
}

export async function getUploadUrl(key: string, contentType: string): Promise<string> {
  if (isMockMode()) {
    return `/api/mock-upload?key=${encodeURIComponent(key)}&type=${encodeURIComponent(contentType)}`;
  }
  return getSignedUrl(r2, new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType }), { expiresIn: 300 });
}

export async function getDownloadUrl(key: string): Promise<string> {
  if (isMockMode()) {
    return `/api/mock-download?key=${encodeURIComponent(key)}`;
  }
  return getSignedUrl(r2, new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: 300 });
}

export async function deleteObject(key: string): Promise<void> {
  if (isMockMode()) {
    await unlink(localPathFor(key)).catch(() => {});
    return;
  }
  await r2.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}

export async function uploadBuffer(key: string, buffer: Buffer, contentType: string): Promise<void> {
  if (isMockMode()) {
    const filePath = localPathFor(key);
    await mkdir(path.dirname(filePath), { recursive: true });
    // Grava o content-type ao lado do arquivo para a rota de download conseguir servi-lo
    // com o Content-Type correto (o filesystem local nao guarda metadata como o S3/R2).
    await writeFile(filePath, buffer);
    await writeFile(`${filePath}.contenttype`, contentType, "utf8");
    return;
  }
  await r2.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    })
  );
}

// Baixa o conteudo bruto de um objeto (ex.: para recalcular hash de integridade no
// momento da assinatura eletronica — ver signContract em src/lib/actions.ts).
export async function downloadBuffer(key: string): Promise<Buffer> {
  if (isMockMode()) {
    const object = await readLocalMockObject(key);
    if (!object) throw new Error("Arquivo nao encontrado no storage local.");
    return object.buffer;
  }
  const res = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
  const byteArray = await res.Body!.transformToByteArray();
  return Buffer.from(byteArray);
}

// Usado apenas pela rota /api/mock-download em desenvolvimento.
export async function readLocalMockObject(key: string): Promise<{ buffer: Buffer; contentType: string } | null> {
  try {
    const filePath = localPathFor(key);
    const buffer = await readFile(filePath);
    const contentType = await readFile(`${filePath}.contenttype`, "utf8").catch(() => "application/octet-stream");
    return { buffer, contentType };
  } catch {
    return null;
  }
}
