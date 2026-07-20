"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Bell, BellOff, BellRing } from "lucide-react";
import {
  getVapidPublicKey,
  savePushSubscription,
  removePushSubscription,
} from "@/lib/actions-account";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

type Status = "unsupported" | "checking" | "unsubscribed" | "subscribed" | "denied";

export function PushNotificationsPanel() {
  const [status, setStatus] = useState<Status>("checking");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        setStatus("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        setStatus("denied");
        return;
      }
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        // Em desenvolvimento o service worker fica desativado (ver src/app/sw.ts) —
        // sem registro ativo, tratamos como indisponível neste ambiente.
        setStatus("unsupported");
        return;
      }
      const existing = await registration.pushManager.getSubscription();
      setStatus(existing ? "subscribed" : "unsubscribed");
    })();
  }, []);

  async function handleSubscribe() {
    setLoading(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus("denied");
        toast.error("Permissão de notificações negada pelo navegador.");
        return;
      }

      const keyRes = await getVapidPublicKey();
      const vapidKey = "data" in keyRes ? keyRes.data : null;
      if (!vapidKey) {
        toast.error("Notificações push não estão configuradas no momento.");
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey) as BufferSource,
      });

      const json = subscription.toJSON();
      const res = await savePushSubscription({
        endpoint: json.endpoint!,
        keys: { p256dh: json.keys!.p256dh!, auth: json.keys!.auth! },
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }

      setStatus("subscribed");
      toast.success("Notificações push ativadas!");
    } catch (e) {
      console.error(e);
      toast.error("Não foi possível ativar as notificações push.");
    } finally {
      setLoading(false);
    }
  }

  async function handleUnsubscribe() {
    setLoading(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await removePushSubscription(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setStatus("unsubscribed");
      toast.success("Notificações push desativadas.");
    } catch (e) {
      console.error(e);
      toast.error("Não foi possível desativar as notificações push.");
    } finally {
      setLoading(false);
    }
  }

  if (status === "checking") return null;

  if (status === "unsupported") {
    return (
      <div className="bg-white/[0.015] border border-white/[0.03] rounded-2xl p-4 flex items-center gap-3">
        <BellOff size={16} className="text-slate-500 shrink-0" />
        <p className="text-xs text-slate-500">
          Notificações push não estão disponíveis neste navegador/ambiente.
        </p>
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div className="bg-red-500/5 border border-red-500/10 rounded-2xl p-4 flex items-center gap-3">
        <BellOff size={16} className="text-red-400 shrink-0" />
        <p className="text-xs text-slate-400">
          Você bloqueou as notificações deste site no navegador. Habilite manualmente nas configurações do site para ativar.
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between p-3.5 bg-white/[0.015] border border-white/[0.02] hover:border-white/[0.05] rounded-2xl transition-all duration-200">
      <div className="flex items-start gap-3 min-w-0 pr-4">
        <div className="p-2 bg-amber-500/10 rounded-xl text-amber-400 shrink-0 mt-0.5">
          {status === "subscribed" ? <BellRing size={15} /> : <Bell size={15} />}
        </div>
        <div>
          <p className="text-xs font-bold text-slate-200">Notificações Push no Navegador</p>
          <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">
            Receba alertas em tempo real mesmo com o portal fechado (mudanças de status de carga, pagamentos, etc.).
          </p>
        </div>
      </div>

      <button
        onClick={status === "subscribed" ? handleUnsubscribe : handleSubscribe}
        disabled={loading}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-50 ${
          status === "subscribed" ? "bg-[#F5C400]" : "bg-white/10"
        }`}
        aria-label="Toggle Notificações Push"
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-slate-900 shadow ring-0 transition duration-200 ease-in-out ${
            status === "subscribed" ? "translate-x-4" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}
