-- CreateTable
CREATE TABLE "product_category_mappings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "internalCategory" TEXT NOT NULL,
    "mlSiteId" TEXT NOT NULL DEFAULT 'MLB',
    "mlCategoryId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "market_trend_snapshots" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "mlSiteId" TEXT NOT NULL,
    "mlCategoryId" TEXT NOT NULL,
    "payloadJson" TEXT NOT NULL,
    "fetchedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "product_category_mappings_internalCategory_key" ON "product_category_mappings"("internalCategory");

-- CreateIndex
CREATE INDEX "market_trend_snapshots_mlCategoryId_fetchedAt_idx" ON "market_trend_snapshots"("mlCategoryId", "fetchedAt");
