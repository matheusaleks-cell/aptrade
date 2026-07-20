-- AlterTable
ALTER TABLE "investments" ADD COLUMN "contractHash" TEXT;
ALTER TABLE "investments" ADD COLUMN "contractSignAgent" TEXT;
ALTER TABLE "investments" ADD COLUMN "contractSignIp" TEXT;
ALTER TABLE "investments" ADD COLUMN "withdrawalDeadline" DATETIME;

-- AlterTable
ALTER TABLE "kyc_documents" ADD COLUMN "backKey" TEXT;
ALTER TABLE "kyc_documents" ADD COLUMN "frontKey" TEXT;

-- AlterTable
ALTER TABLE "operation_cycles" ADD COLUMN "appliedOpExRate" REAL;
ALTER TABLE "operation_cycles" ADD COLUMN "appliedSalesTaxRate" REAL;

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "jti" TEXT NOT NULL,
    "userAgent" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" DATETIME,
    CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "actorId" TEXT,
    "actorName" TEXT NOT NULL,
    "actorEmail" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "details" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "contactName" TEXT,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "bankDetails" TEXT,
    "rating" INTEGER NOT NULL DEFAULT 5,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "import_lots" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "batchCode" TEXT NOT NULL,
    "operationId" TEXT NOT NULL,
    "supplierId" TEXT,
    "countryOrigin" TEXT,
    "purchaseDate" DATETIME,
    "expectedShipmentDate" DATETIME,
    "expectedArrivalDate" DATETIME,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "exchangeRate" REAL NOT NULL DEFAULT 5.0,
    "fobValue" REAL NOT NULL DEFAULT 0,
    "freight" REAL NOT NULL DEFAULT 0,
    "insurance" REAL NOT NULL DEFAULT 0,
    "customsTaxes" REAL NOT NULL DEFAULT 0,
    "customsFees" REAL NOT NULL DEFAULT 0,
    "totalCostNationalized" REAL NOT NULL DEFAULT 0,
    "quantityItems" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'PEDIDO_FEITO',
    "expectedMarginPct" REAL,
    "realizedMarginPct" REAL,
    "contractedRate" REAL,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "import_lots_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "funding_operations" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "import_lots_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "suppliers" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "customers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL DEFAULT 'B2B',
    "name" TEXT NOT NULL,
    "cpfCnpj" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "state" TEXT,
    "city" TEXT,
    "address" TEXT,
    "cep" TEXT,
    "category" TEXT,
    "source" TEXT,
    "notes" TEXT,
    "fantasyName" TEXT,
    "stateRegistration" TEXT,
    "responsibleName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "sales_orders" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderNumber" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "sellerId" TEXT,
    "products" TEXT NOT NULL,
    "totalValue" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RASCUNHO',
    "paymentMethod" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "sales_orders_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "sales_orders_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "documents" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'PDF',
    "category" TEXT NOT NULL DEFAULT 'Legal',
    "size" TEXT,
    "base64Data" TEXT,
    "storageKey" TEXT,
    "mimeType" TEXT,
    "projectId" TEXT,
    "operationId" TEXT,
    "userId" TEXT,
    "customerId" TEXT,
    "lotId" TEXT,
    "realizedValue" REAL,
    "realizedDate" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "documents_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "funding_projects" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "documents_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "funding_operations" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "documents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "documents_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "documents_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "import_lots" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "leads" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NOVO',
    "priority" TEXT NOT NULL DEFAULT 'MEDIA',
    "value" REAL,
    "source" TEXT,
    "interests" TEXT,
    "taxId" TEXT,
    "state" TEXT,
    "customerType" TEXT,
    "notes" TEXT,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "assignedToId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "leads_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "lead_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "leadId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "userName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lead_logs_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "financial_distribution_rules" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL DEFAULT 'Padrão',
    "reinvestmentPct" REAL NOT NULL DEFAULT 0,
    "investorPct" REAL NOT NULL DEFAULT 50,
    "companyPct" REAL NOT NULL DEFAULT 50,
    "reservePct" REAL NOT NULL DEFAULT 0,
    "operationalCost" REAL NOT NULL DEFAULT 15,
    "salesCommission" REAL NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "withdrawal_requests" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "pixKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "withdrawal_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'INFO',
    "read" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "simulations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "leadId" TEXT,
    "inputsJson" TEXT NOT NULL,
    "resultsJson" TEXT NOT NULL,
    "description" TEXT,
    "riskNotes" TEXT,
    "expectedMonths" INTEGER,
    "minInvestment" REAL,
    "status" TEXT NOT NULL DEFAULT 'ENVIADA',
    "projectId" TEXT,
    "userId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "simulations_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "simulations_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "funding_projects" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "simulations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "push_subscriptions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "push_subscriptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_cycle_sales" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cycleId" TEXT NOT NULL,
    "buyerName" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" REAL NOT NULL,
    "totalValue" REAL NOT NULL,
    "saleDate" DATETIME NOT NULL,
    "customerId" TEXT,
    "lotId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cycle_sales_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "operation_cycles" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "cycle_sales_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "cycle_sales_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "import_lots" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_cycle_sales" ("buyerName", "createdAt", "cycleId", "id", "quantity", "saleDate", "totalValue", "unitPrice") SELECT "buyerName", "createdAt", "cycleId", "id", "quantity", "saleDate", "totalValue", "unitPrice" FROM "cycle_sales";
DROP TABLE "cycle_sales";
ALTER TABLE "new_cycle_sales" RENAME TO "cycle_sales";
CREATE TABLE "new_funding_projects" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "productCategory" TEXT NOT NULL,
    "maxCycles" INTEGER NOT NULL DEFAULT 1,
    "profitSplitPct" REAL NOT NULL DEFAULT 0.50,
    "payoutRule" TEXT NOT NULL DEFAULT 'AT_SETTLEMENT',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "riskNotes" TEXT,
    "ownerId" TEXT,
    "ownerApproved" BOOLEAN NOT NULL DEFAULT false,
    "riskLevel" TEXT NOT NULL DEFAULT 'MEDIO',
    "ownerRating" TEXT NOT NULL DEFAULT 'C',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "funding_projects_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_funding_projects" ("createdAt", "description", "id", "maxCycles", "name", "payoutRule", "productCategory", "profitSplitPct", "status", "updatedAt") SELECT "createdAt", "description", "id", "maxCycles", "name", "payoutRule", "productCategory", "profitSplitPct", "status", "updatedAt" FROM "funding_projects";
DROP TABLE "funding_projects";
ALTER TABLE "new_funding_projects" RENAME TO "funding_projects";
CREATE TABLE "new_system_configs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "iiRate" REAL NOT NULL DEFAULT 0.18,
    "pisRate" REAL NOT NULL DEFAULT 0.021,
    "cofinsRate" REAL NOT NULL DEFAULT 0.0965,
    "icmsRate" REAL NOT NULL DEFAULT 0.18,
    "salesTaxRate" REAL NOT NULL DEFAULT 0.08,
    "opExRate" REAL NOT NULL DEFAULT 0.15,
    "siscomexFixed" REAL NOT NULL DEFAULT 154.23,
    "cvmLimit" REAL NOT NULL DEFAULT 20000,
    "companyName" TEXT NOT NULL DEFAULT 'APTRADE Importação S.A.',
    "companyCnpj" TEXT,
    "supportEmail" TEXT,
    "supportPhone" TEXT,
    "sessionDurationDays" INTEGER NOT NULL DEFAULT 7,
    "maxLoginAttempts" INTEGER NOT NULL DEFAULT 5,
    "lockoutMinutes" INTEGER NOT NULL DEFAULT 15,
    "passwordMinLength" INTEGER NOT NULL DEFAULT 6,
    "maintenanceMode" BOOLEAN NOT NULL DEFAULT false,
    "maintenanceMessage" TEXT,
    "notifyAdminsOnNewWithdrawal" BOOLEAN NOT NULL DEFAULT true,
    "notifyAdminsOnPendingInvestment" BOOLEAN NOT NULL DEFAULT true,
    "investorDocCategories" TEXT NOT NULL DEFAULT '["Contrato","Comprovante","Legal","Fiscal","Outros"]',
    "ownerDocCategories" TEXT NOT NULL DEFAULT '["Contrato Social","Comprovante de Endereço","Societário","Outros"]',
    "updatedByName" TEXT,
    "updatedByEmail" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_system_configs" ("cofinsRate", "createdAt", "cvmLimit", "icmsRate", "id", "iiRate", "opExRate", "pisRate", "salesTaxRate", "updatedAt") SELECT "cofinsRate", "createdAt", "cvmLimit", "icmsRate", "id", "iiRate", "opExRate", "pisRate", "salesTaxRate", "updatedAt" FROM "system_configs";
DROP TABLE "system_configs";
ALTER TABLE "new_system_configs" RENAME TO "system_configs";
CREATE TABLE "new_users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'INVESTOR',
    "personType" TEXT NOT NULL DEFAULT 'PF',
    "cpfCnpj" TEXT,
    "phone" TEXT,
    "rg" TEXT,
    "address" TEXT,
    "cep" TEXT,
    "street" TEXT,
    "addressNumber" TEXT,
    "complement" TEXT,
    "neighborhood" TEXT,
    "city" TEXT,
    "state" TEXT,
    "tradeName" TEXT,
    "stateRegistration" TEXT,
    "profession" TEXT,
    "bankName" TEXT,
    "bankAgency" TEXT,
    "bankAccount" TEXT,
    "pixKey" TEXT,
    "bankReferences" TEXT,
    "commercialRefs" TEXT,
    "avatarUrl" TEXT,
    "approved" BOOLEAN NOT NULL DEFAULT false,
    "companyName" TEXT,
    "suitabilityResult" TEXT,
    "suitabilityFilledAt" DATETIME,
    "isQualifiedInvestor" BOOLEAN NOT NULL DEFAULT false,
    "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" DATETIME,
    "hideBalances" BOOLEAN NOT NULL DEFAULT false,
    "notifyOpportunities" BOOLEAN NOT NULL DEFAULT true,
    "notifyTransactions" BOOLEAN NOT NULL DEFAULT true,
    "notifyDocuments" BOOLEAN NOT NULL DEFAULT true,
    "deletionRequestedAt" DATETIME,
    "totpSecret" TEXT,
    "totpEnabled" BOOLEAN NOT NULL DEFAULT false,
    "recoveryCodes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_users" ("approved", "bankAccount", "bankAgency", "bankName", "cpfCnpj", "createdAt", "email", "id", "isQualifiedInvestor", "name", "password", "phone", "pixKey", "role", "suitabilityFilledAt", "suitabilityResult", "updatedAt") SELECT "approved", "bankAccount", "bankAgency", "bankName", "cpfCnpj", "createdAt", "email", "id", "isQualifiedInvestor", "name", "password", "phone", "pixKey", "role", "suitabilityFilledAt", "suitabilityResult", "updatedAt" FROM "users";
DROP TABLE "users";
ALTER TABLE "new_users" RENAME TO "users";
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "users_cpfCnpj_key" ON "users"("cpfCnpj");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "sessions_jti_key" ON "sessions"("jti");

-- CreateIndex
CREATE UNIQUE INDEX "import_lots_batchCode_key" ON "import_lots"("batchCode");

-- CreateIndex
CREATE UNIQUE INDEX "customers_cpfCnpj_key" ON "customers"("cpfCnpj");

-- CreateIndex
CREATE UNIQUE INDEX "sales_orders_orderNumber_key" ON "sales_orders"("orderNumber");

-- CreateIndex
CREATE UNIQUE INDEX "push_subscriptions_endpoint_key" ON "push_subscriptions"("endpoint");

