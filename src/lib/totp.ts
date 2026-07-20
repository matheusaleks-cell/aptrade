import { authenticator } from "otplib";

// Tolerância de 1 passo (30s) para trás/frente, absorvendo pequeno drift de relógio
// entre servidor e o app autenticador do usuário sem enfraquecer o TOTP na prática.
authenticator.options = { window: 1 };

export { authenticator };
