import crypto from "crypto";
import { prisma } from "./prisma";

// Partículas que não entram no usuário: "Maria da Silva" → maria.silva
const SKIP_WORDS = new Set(["da", "de", "do", "das", "dos", "e", "ltda", "me", "epp", "sa", "s.a", "eireli"]);

function slugWord(w: string): string {
  return w
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/** Base do usuário a partir do nome: primeiro + último nome (ex.: "Matheus Aleksander Souza" → "matheus.souza"). */
export function usernameBase(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .map(slugWord)
    .filter((w) => w && !SKIP_WORDS.has(w));
  if (words.length === 0) return "usuario";
  if (words.length === 1) return words[0];
  return `${words[0]}.${words[words.length - 1]}`;
}

/** Gera um usuário único: matheus.souza, matheus.souza2, matheus.souza3... */
export async function generateUniqueUsername(name: string): Promise<string> {
  const base = usernameBase(name);
  const taken = await prisma.user.findMany({
    where: { username: { startsWith: base } },
    select: { username: true },
  });
  const used = new Set(taken.map((t) => t.username));
  if (!used.has(base)) return base;
  for (let i = 2; i < 1000; i++) {
    const candidate = `${base}${i}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${base}.${crypto.randomBytes(3).toString("hex")}`;
}

// Sem caracteres ambíguos (0/O, 1/l/I) para facilitar repassar por telefone/WhatsApp
const PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

/** Senha provisória aleatória, ex.: "Kp7mX-4rQa9". */
export function generateTempPassword(): string {
  const chars = Array.from({ length: 10 }, () => PASSWORD_ALPHABET[crypto.randomInt(PASSWORD_ALPHABET.length)]);
  return `${chars.slice(0, 5).join("")}-${chars.slice(5).join("")}`;
}
