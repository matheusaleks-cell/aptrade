-- Login por usuário (ex.: matheus.souza) e senha provisória com troca obrigatória
ALTER TABLE "users" ADD COLUMN "username" TEXT;
ALTER TABLE "users" ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- Modelo de contrato editável nas Configurações
ALTER TABLE "system_configs" ADD COLUMN "contractTemplate" TEXT;
