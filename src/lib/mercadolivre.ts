// Cliente minimo da API publica do Mercado Livre para o Radar de Mercado (Fase 5).
// Usa client_credentials (app-only, sem OAuth por usuario) porque so consumimos dados
// agregados de mercado (/trends e /search), nao dados de uma conta vendedora especifica
// — token renovado a cada execucao do job, sem necessidade de persistir/atualizar
// refresh_token.

interface MlTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface MlTrendItem {
  keyword: string;
  url: string;
}

export interface MlProduct {
  id: string;
  title: string;
  price: number;
  currencyId: string;
  thumbnail: string;
  permalink: string;
  soldQuantity?: number;
  originalPrice?: number;
  freeShipping?: boolean;
  installmentsText?: string;
  sellerName?: string;
  condition?: string;
}

export async function getAccessToken(): Promise<string> {
  const clientId = process.env.ML_CLIENT_ID;
  const clientSecret = process.env.ML_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("ML_CLIENT_ID/ML_CLIENT_SECRET não configurados.");
  }

  const res = await fetch("https://api.mercadolibre.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });

  if (!res.ok) {
    throw new Error(`Falha ao obter token do Mercado Livre (${res.status}): ${await res.text()}`);
  }

  const data = (await res.json()) as MlTokenResponse;
  return data.access_token;
}

export async function fetchCategoryTrends(mlSiteId: string, mlCategoryId: string, token: string): Promise<MlTrendItem[]> {
  const res = await fetch(`https://api.mercadolibre.com/trends/${mlSiteId}/${mlCategoryId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error(`Falha ao buscar tendências (${mlSiteId}/${mlCategoryId}, status ${res.status}): ${await res.text()}`);
  }

  return (await res.json()) as MlTrendItem[];
}

// Busca os anúncios reais que aparecem para um termo em alta.
export async function searchProducts(mlSiteId: string, query: string, token?: string, limit = 4): Promise<MlProduct[]> {
  try {
    const url = new URL(`https://api.mercadolibre.com/sites/${mlSiteId}/search`);
    url.searchParams.set("q", query);
    url.searchParams.set("limit", String(limit));

    const headers: Record<string, string> = { "User-Agent": "APTRADE-App/1.0" };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(url, { headers });

    if (!res.ok) {
      // Sem dados reais, não exibimos nada: nunca inventar anúncios ou vendas.
      console.warn(`[searchProducts] API ML retornou ${res.status} para "${query}". Nenhum anúncio exibido.`);
      return [];
    }

    const data = (await res.json()) as { results: any[] };
    if (!data.results || data.results.length === 0) {
      return [];
    }

    return data.results.map((item) => {
      const rawThumb = item.thumbnail || item.pictures?.[0]?.url || "";
      const httpsThumb = rawThumb
        .replace(/^http:/, "https:")
        .replace("-I.jpg", "-O.jpg")
        .replace("-I.png", "-O.png");

      let installmentsText = undefined;
      if (item.installments) {
        installmentsText = `${item.installments.quantity}x R$ ${item.installments.amount?.toFixed(2)}`;
      }

      return {
        id: item.id,
        title: item.title,
        price: item.price,
        currencyId: item.currency_id || "BRL",
        thumbnail: httpsThumb || "https://images.unsplash.com/photo-1526738549149-8e07eca6c147?w=400&auto=format&fit=crop&q=80",

        permalink: item.permalink,
        soldQuantity: item.sold_quantity ?? item.invariants?.sold_quantity ?? undefined,
        originalPrice: item.original_price ?? item.price,
        freeShipping: Boolean(item.shipping?.free_shipping),
        installmentsText,
        sellerName: item.official_store_name || item.seller?.nickname || "Vendedor ML",
        condition: item.condition === "new" ? "Novo" : "Usado",
      };
    });
  } catch (err) {
    console.warn(`[searchProducts] Exceção ao buscar "${query}":`, err);
    return [];
  }
}



// Busca a cotação comercial do Dólar (USD/BRL) via AwesomeAPI (gratuita) com fallback resiliente
export async function getUsdExchangeRate(): Promise<number> {
  try {
    const res = await fetch("https://economia.awesomeapi.com.br/json/last/USD-BRL", {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return 5.65;
    const data = await res.json();
    const rate = parseFloat(data.USDBRL?.bid);
    return isNaN(rate) ? 5.65 : rate;
  } catch (err) {
    console.error("[getUsdExchangeRate] Erro ao buscar dólar:", err);
    return 5.65;
  }
}

