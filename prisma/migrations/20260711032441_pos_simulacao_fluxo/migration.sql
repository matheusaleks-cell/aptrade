/*
  Warnings:

  - You are about to drop the column `userId` on the `simulations` table. All the data in the column will be lost.

*/
-- CreateTable
CREATE TABLE "payment_requests" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "operationId" TEXT NOT NULL,
    "requestedForId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "dueDate" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "proofDocumentId" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "payment_requests_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "funding_operations" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "payment_requests_requestedForId_fkey" FOREIGN KEY ("requestedForId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "payment_requests_proofDocumentId_fkey" FOREIGN KEY ("proofDocumentId") REFERENCES "documents" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "project_timeline_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT,
    "documentId" TEXT,
    "createdByUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "project_timeline_events_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "funding_projects" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "project_timeline_events_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "documents" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "project_timeline_events_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "access_invite_tokens" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "usedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "access_invite_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_simulations" (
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
    "investorId" TEXT,
    "investorStatus" TEXT,
    "ownerId" TEXT,
    "ownerStatus" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "simulations_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "simulations_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "funding_projects" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "simulations_investorId_fkey" FOREIGN KEY ("investorId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "simulations_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
-- Backfill: a coluna "userId" antiga apontava para o investidor OU o tomador (nunca os
-- dois); decide qual campo novo populariza-la conforme o role do usuario vinculado, para
-- nao perder o vinculo de simulacoes ja enviadas antes desta migration.
INSERT INTO "new_simulations" ("createdAt", "description", "expectedMonths", "id", "inputsJson", "leadId", "minInvestment", "name", "projectId", "resultsJson", "riskNotes", "status", "updatedAt", "investorId", "investorStatus", "ownerId", "ownerStatus")
SELECT
  s."createdAt", s."description", s."expectedMonths", s."id", s."inputsJson", s."leadId", s."minInvestment", s."name", s."projectId", s."resultsJson", s."riskNotes", s."status", s."updatedAt",
  CASE WHEN u."role" = 'INVESTOR' THEN s."userId" ELSE NULL END,
  CASE WHEN u."role" = 'INVESTOR' THEN s."status" ELSE NULL END,
  CASE WHEN u."role" = 'PROJECT_OWNER' THEN s."userId" ELSE NULL END,
  CASE WHEN u."role" = 'PROJECT_OWNER' THEN s."status" ELSE NULL END
FROM "simulations" s
LEFT JOIN "users" u ON u."id" = s."userId";
DROP TABLE "simulations";
ALTER TABLE "new_simulations" RENAME TO "simulations";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "access_invite_tokens_token_key" ON "access_invite_tokens"("token");
