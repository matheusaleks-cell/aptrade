-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_investments" (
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
    "contractHash" TEXT,
    "contractSignIp" TEXT,
    "contractSignAgent" TEXT,
    "withdrawalDeadline" DATETIME,
    "autoReinvest" BOOLEAN NOT NULL DEFAULT false,
    "notifyTransit" BOOLEAN NOT NULL DEFAULT true,
    "autoRedeem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "investments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "investments_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "funding_operations" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_investments" ("amount", "contractHash", "contractSignAgent", "contractSignIp", "contractSignedAt", "contractUrl", "createdAt", "grossReturn", "id", "irAmount", "netReturn", "operationId", "status", "updatedAt", "userId", "withdrawalDeadline") SELECT "amount", "contractHash", "contractSignAgent", "contractSignIp", "contractSignedAt", "contractUrl", "createdAt", "grossReturn", "id", "irAmount", "netReturn", "operationId", "status", "updatedAt", "userId", "withdrawalDeadline" FROM "investments";
DROP TABLE "investments";
ALTER TABLE "new_investments" RENAME TO "investments";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
