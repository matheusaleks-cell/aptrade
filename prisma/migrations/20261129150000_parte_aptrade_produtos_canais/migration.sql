-- Parte da Aptrade sobre o lucro (por projeto, no ciclo e padrão nas configurações)
ALTER TABLE "funding_projects" ADD COLUMN "aptradeSharePct" REAL NOT NULL DEFAULT 0;
ALTER TABLE "operation_cycles" ADD COLUMN "aptradeShare" REAL NOT NULL DEFAULT 0;
ALTER TABLE "system_configs" ADD COLUMN "aptradeSharePct" REAL NOT NULL DEFAULT 0.1;

-- Limite anual CVM desligado por padrão (0 = sem limite)
UPDATE "system_configs" SET "cvmLimit" = 0;

-- Produtos (modelos/variações) importados em cada projeto
CREATE TABLE "project_products" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT,
    "quantityImported" INTEGER NOT NULL DEFAULT 0,
    "unitCost" REAL,
    "suggestedPrice" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "project_products_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "funding_projects" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Venda: produto, canal e quem registrou
ALTER TABLE "cycle_sales" ADD COLUMN "productId" TEXT REFERENCES "project_products" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "cycle_sales" ADD COLUMN "channel" TEXT;
ALTER TABLE "cycle_sales" ADD COLUMN "registeredById" TEXT;
