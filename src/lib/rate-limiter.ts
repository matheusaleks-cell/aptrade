import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

let limiter: Ratelimit | null = null;

if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
  try {
    const redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });

    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "5 m"), // 10 tentativas a cada 5 minutos
      analytics: true,
      prefix: "@upstash/ratelimit",
    });
  } catch (err) {
    console.error("[ratelimit] Falha ao inicializar Upstash Redis:", err);
  }
} else {
  console.warn(
    "[ratelimit] UPSTASH_REDIS_REST_URL ou UPSTASH_REDIS_REST_TOKEN não configurados. Rate Limiting desativado."
  );
}

/**
 * Verifica se um IP ultrapassou o limite de requisições.
 * Adota a estratégia de fail-open: retorna falso caso ocorra alguma falha na conexão ou
 * se o serviço não estiver configurado.
 */
export async function isRateLimited(ip: string): Promise<boolean> {
  if (!limiter) return false;

  try {
    const { success } = await limiter.limit(ip);
    return !success;
  } catch (err) {
    console.error("[ratelimit] Erro ao verificar limite de requisições:", err);
    return false; // Fail-open
  }
}
