import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { Serwist, NetworkFirst, NetworkOnly } from "serwist";

declare global {
  interface ServiceWorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // 1. Páginas de navegação do Investidor: NetworkFirst (tenta rede, cai no cache se falhar)
    {
      matcher: ({ request, url }) => {
        return request.mode === "navigate" && url.pathname.startsWith("/investidor");
      },
      handler: new NetworkFirst({
        cacheName: "aptrade-investor-pages",
        plugins: [
          {
            cacheWillUpdate: async ({ response }) => {
              if (response && response.status === 200) return response;
              return null;
            },
          },
        ],
      }),
    },
    // 2. Ações financeiras, submissões e APIs: NetworkOnly (nunca exibe do cache por segurança de saldos)
    {
      matcher: ({ request, url }) => {
        return (
          request.method === "POST" ||
          url.pathname.startsWith("/api") ||
          url.pathname.includes("/_next/data") ||
          request.headers.get("x-nextjs-data") !== null
        );
      },
      handler: new NetworkOnly(),
    },
    // 3. Cache padrão de assets do Serwist
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        matcher: ({ request }) => request.mode === "navigate",
        url: "/~offline",
      },
    ],
  },
});

serwist.addEventListeners();

// Web Push (Fase 3.2): exibe a notificacao enviada por src/lib/notify.ts
// (payload: JSON.stringify({ title, message, type })).
self.addEventListener("push", (event: PushEvent) => {
  let payload: { title?: string; message?: string; type?: string; role?: string } = {};
  try {
    payload = event.data?.json() ?? {};
  } catch {
    payload = { title: "APTRADE", message: event.data?.text() ?? "" };
  }

  const title = payload.title || "APTRADE";
  const options: NotificationOptions = {
    body: payload.message || "",
    icon: "/icon-192x192.png",
    badge: "/icon-192x192.png",
    data: { type: payload.type || "INFO", role: payload.role },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event: NotificationEvent) => {
  event.notification.close();

  const targetUrl = event.notification.data?.role === "PROJECT_OWNER"
    ? "/dono-projeto/notificacoes"
    : "/investidor/notificacoes";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(targetUrl) && "focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
