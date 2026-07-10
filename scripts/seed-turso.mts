import "dotenv/config";
import { createClient } from "@libsql/client";
import bcrypt from "bcryptjs";

const TURSO_URL = process.env.TURSO_DATABASE_URL;
const TURSO_TOKEN = process.env.TURSO_AUTH_TOKEN;

if (!TURSO_URL || !TURSO_TOKEN) {
  console.error("Defina TURSO_DATABASE_URL e TURSO_AUTH_TOKEN no .env");
  process.exit(1);
}

const db = createClient({ url: TURSO_URL, authToken: TURSO_TOKEN });

const SCHEMA_STMTS = [
  `CREATE TABLE IF NOT EXISTS "users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'INVESTOR',
    "cpfCnpj" TEXT,
    "phone" TEXT,
    "rg" TEXT,
    "address" TEXT,
    "profession" TEXT,
    "bankName" TEXT,
    "bankAgency" TEXT,
    "bankAccount" TEXT,
    "pixKey" TEXT,
    "bankReferences" TEXT,
    "commercialRefs" TEXT,
    "avatarUrl" TEXT,
    "approved" BOOLEAN NOT NULL DEFAULT false,
    "suitabilityResult" TEXT,
    "suitabilityFilledAt" DATETIME,
    "isQualifiedInvestor" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key" ON "users"("email")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "users_cpfCnpj_key" ON "users"("cpfCnpj")`,

  `CREATE TABLE IF NOT EXISTS "kyc_documents" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "docType" TEXT NOT NULL,
    "frontPath" TEXT NOT NULL,
    "backPath" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewNote" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "kyc_documents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS "customers" (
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
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "customers_cpfCnpj_key" ON "customers"("cpfCnpj")`,

  `CREATE TABLE IF NOT EXISTS "suppliers" (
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
  )`,

  `CREATE TABLE IF NOT EXISTS "funding_projects" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "productCategory" TEXT NOT NULL,
    "maxCycles" INTEGER NOT NULL DEFAULT 1,
    "profitSplitPct" REAL NOT NULL DEFAULT 0.50,
    "payoutRule" TEXT NOT NULL DEFAULT 'AT_SETTLEMENT',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "system_configs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "iiRate" REAL NOT NULL DEFAULT 0.18,
    "pisRate" REAL NOT NULL DEFAULT 0.021,
    "cofinsRate" REAL NOT NULL DEFAULT 0.0965,
    "icmsRate" REAL NOT NULL DEFAULT 0.18,
    "salesTaxRate" REAL NOT NULL DEFAULT 0.08,
    "opExRate" REAL NOT NULL DEFAULT 0.15,
    "cvmLimit" REAL NOT NULL DEFAULT 20000,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "financial_distribution_rules" (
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
  )`,

  `CREATE TABLE IF NOT EXISTS "funding_operations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "operationCode" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "totalAmount" REAL NOT NULL,
    "fundedAmount" REAL NOT NULL DEFAULT 0,
    "minInvestment" REAL NOT NULL DEFAULT 1000,
    "modality" TEXT NOT NULL DEFAULT 'PROFIT_SHARE',
    "fixedRateMonthly" REAL,
    "expectedMonths" INTEGER NOT NULL DEFAULT 6,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "openDate" DATETIME,
    "closeDate" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "funding_operations_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "funding_projects" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "funding_operations_operationCode_key" ON "funding_operations"("operationCode")`,

  `CREATE TABLE IF NOT EXISTS "import_cost_entries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "operationId" TEXT NOT NULL,
    "fobValue" REAL NOT NULL,
    "freight" REAL NOT NULL,
    "insurance" REAL NOT NULL,
    "quantity" INTEGER NOT NULL,
    "exchangeRate" REAL NOT NULL,
    "iiRate" REAL NOT NULL DEFAULT 0.18,
    "pisRate" REAL NOT NULL DEFAULT 0.021,
    "cofinsRate" REAL NOT NULL DEFAULT 0.0965,
    "icmsRate" REAL NOT NULL DEFAULT 0.18,
    "icmsFactor" REAL NOT NULL DEFAULT 0.82,
    "salesTaxRate" REAL NOT NULL DEFAULT 0.08,
    "opExRate" REAL NOT NULL DEFAULT 0.15,
    "siscomexFixed" REAL NOT NULL DEFAULT 154.23,
    "customsOpCost" REAL NOT NULL DEFAULT 0,
    "sellingPrice" REAL,
    "isActual" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "import_cost_entries_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "funding_operations" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS "investments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "operationId" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "grossReturn" REAL,
    "irAmount" REAL,
    "netReturn" REAL,
    "contractUrl" TEXT,
    "contractSignedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "investments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "investments_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "funding_operations" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS "operation_cycles" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "operationId" TEXT NOT NULL,
    "cycleNumber" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "grossRevenue" REAL NOT NULL DEFAULT 0,
    "totalCost" REAL NOT NULL DEFAULT 0,
    "investorShare" REAL NOT NULL DEFAULT 0,
    "companyShare" REAL NOT NULL DEFAULT 0,
    "carryover" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "operation_cycles_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "funding_operations" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS "cycle_sales" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cycleId" TEXT NOT NULL,
    "buyerName" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" REAL NOT NULL,
    "totalValue" REAL NOT NULL,
    "saleDate" DATETIME NOT NULL,
    "customerId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cycle_sales_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "operation_cycles" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "cycle_sales_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers" ("id") ON DELETE SET NULL ON UPDATE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS "import_lots" (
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
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "import_lots_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "funding_operations" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "import_lots_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "suppliers" ("id") ON DELETE SET NULL ON UPDATE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "import_lots_batchCode_key" ON "import_lots"("batchCode")`,

  `CREATE TABLE IF NOT EXISTS "documents" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'PDF',
    "category" TEXT NOT NULL DEFAULT 'Legal',
    "size" TEXT,
    "base64Data" TEXT NOT NULL,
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
  )`,

  `CREATE TABLE IF NOT EXISTS "leads" (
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
  )`,

  `CREATE TABLE IF NOT EXISTS "lead_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "leadId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "userName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lead_logs_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS "sales_orders" (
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
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "sales_orders_orderNumber_key" ON "sales_orders"("orderNumber")`,

  `CREATE TABLE IF NOT EXISTS "withdrawal_requests" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "pixKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "withdrawal_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS "notifications" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'INFO',
    "read" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
];

function cuid(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  return `c${timestamp}${random}`;
}

async function main() {
  console.log("Aplicando schema ao Turso...");

  for (const stmt of SCHEMA_STMTS) {
    await db.execute(stmt);
  }
  console.log("Schema aplicado.");

  const now = new Date().toISOString();
  const adminPassword = await bcrypt.hash("admin123", 10);
  const investorPassword = await bcrypt.hash("123456", 10);

  // Admin
  const existingAdmin = await db.execute({
    sql: "SELECT id FROM users WHERE email = ?",
    args: ["admin@aptrade.com.br"],
  });
  if (existingAdmin.rows.length === 0) {
    await db.execute({
      sql: `INSERT INTO users (id, name, email, password, role, cpfCnpj, approved, createdAt, updatedAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [cuid(), "Administrador Aptrade", "admin@aptrade.com.br", adminPassword, "ADMIN", "00.000.000/0001-00", true, now, now],
    });
    console.log("Admin criado.");
  } else {
    console.log("Admin já existe.");
  }

  // Investidor demo
  const existingInvestor = await db.execute({
    sql: "SELECT id FROM users WHERE email = ?",
    args: ["investidor@aptrade.com.br"],
  });
  if (existingInvestor.rows.length === 0) {
    const investorId = cuid();
    await db.execute({
      sql: `INSERT INTO users (id, name, email, password, role, cpfCnpj, phone, bankName, bankAgency, bankAccount, pixKey, approved, createdAt, updatedAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [investorId, "João Silva", "investidor@aptrade.com.br", investorPassword, "INVESTOR",
             "123.456.789-00", "(11) 99999-0000", "Banco do Brasil", "1234", "56789-0",
             "investidor@aptrade.com.br", true, now, now],
    });
    console.log("Investidor demo criado. ID:", investorId);

    // Projeto e operações demo
    const projectId = cuid();
    await db.execute({
      sql: `INSERT INTO funding_projects (id, name, description, productCategory, maxCycles, profitSplitPct, payoutRule, createdAt, updatedAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [projectId, "Importação Vezir VR12 Pump",
             "Lote de bombas de vácuo industriais Vezir VR12 para revenda no mercado nacional.",
             "8414.10.00", 3, 0.5, "REINVEST", now, now],
    });

    const op1Id = cuid();
    await db.execute({
      sql: `INSERT INTO funding_operations (id, operationCode, projectId, totalAmount, fundedAmount, minInvestment, modality, status, openDate, closeDate, expectedMonths, createdAt, updatedAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [op1Id, "OP-2026-001", projectId, 150000, 150000, 5000, "PROFIT_SHARE",
             "SOLD", "2026-01-15T00:00:00Z", "2026-02-15T00:00:00Z", 6, now, now],
    });

    const op2Id = cuid();
    await db.execute({
      sql: `INSERT INTO funding_operations (id, operationCode, projectId, totalAmount, fundedAmount, minInvestment, modality, status, openDate, expectedMonths, createdAt, updatedAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [op2Id, "OP-2026-002", projectId, 200000, 120000, 10000, "PROFIT_SHARE",
             "OPEN", "2026-05-01T00:00:00Z", 6, now, now],
    });

    // Investimentos do investidor demo
    await db.execute({
      sql: `INSERT INTO investments (id, userId, operationId, amount, status, grossReturn, irAmount, netReturn, contractSignedAt, createdAt, updatedAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [cuid(), investorId, op1Id, 50000, "SETTLED", 12500, 2500, 10000,
             "2026-01-20T00:00:00Z", now, now],
    });

    await db.execute({
      sql: `INSERT INTO investments (id, userId, operationId, amount, status, createdAt, updatedAt)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [cuid(), investorId, op2Id, 30000, "CONFIRMED", now, now],
    });

    console.log("Dados demo criados.");
  } else {
    console.log("Investidor demo já existe.");
  }

  console.log("\nConcluído!");
  console.log("Admin: admin@aptrade.com.br / admin123");
  console.log("Investidor: investidor@aptrade.com.br / 123456");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.close());
