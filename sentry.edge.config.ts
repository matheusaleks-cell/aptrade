import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 0.1,
  debug: false,
  beforeSend(event) {
    // Sanitização de dados confidenciais antes do envio ao Sentry
    if (event.request && event.request.headers) {
      delete event.request.headers["cookie"];
      delete event.request.headers["authorization"];
    }

    const redact = (obj: any) => {
      if (!obj || typeof obj !== "object") return;
      for (const key in obj) {
        if (["password", "pixKey", "base64Data", "bankAccount", "bankAgency"].includes(key)) {
          obj[key] = "[REDACTED]";
        } else if (typeof obj[key] === "object") {
          redact(obj[key]);
        }
      }
    };

    if (event.extra) redact(event.extra);
    if (event.breadcrumbs) {
      event.breadcrumbs.forEach((breadcrumb) => {
        if (breadcrumb.data) redact(breadcrumb.data);
      });
    }

    return event;
  },
});
