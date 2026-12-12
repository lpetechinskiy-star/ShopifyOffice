-- CreateTable
CREATE TABLE "PricePoint" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT,
    "kind" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "platform" TEXT NOT NULL,
    "label" TEXT,
    "url" TEXT,
    "basis" TEXT NOT NULL,
    "note" TEXT,
    "daysMin" INTEGER,
    "daysMax" INTEGER,
    "sourceId" TEXT,
    "taskId" TEXT,
    "retrievedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PricePoint_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ApiCache" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "service" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ApiUsage" (
    "service" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "credits" REAL NOT NULL DEFAULT 0,
    "requests" INTEGER NOT NULL DEFAULT 0,
    "cached" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL,

    PRIMARY KEY ("service", "month")
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Supplier" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "url" TEXT,
    "productId" TEXT,
    "unitPrice" REAL,
    "shippingCost" REAL,
    "shippingDaysMin" INTEGER,
    "shippingDaysMax" INTEGER,
    "moq" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "shippingOptions" TEXT NOT NULL DEFAULT '[]',
    "verifiedFacts" TEXT NOT NULL DEFAULT '[]',
    "unverifiedFacts" TEXT NOT NULL DEFAULT '[]',
    "risks" TEXT NOT NULL DEFAULT '[]',
    "questions" TEXT NOT NULL DEFAULT '[]',
    "reviewsSummary" TEXT,
    "reliability" TEXT NOT NULL DEFAULT 'unknown',
    "verification" TEXT NOT NULL DEFAULT 'not_verified',
    "method" TEXT NOT NULL DEFAULT 'browser',
    "sourceId" TEXT,
    "platform" TEXT,
    "priceBasis" TEXT,
    "priceNote" TEXT,
    "priceCheckedAt" DATETIME,
    "variants" TEXT NOT NULL DEFAULT '[]',
    "externalId" TEXT,
    "taskId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Supplier_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Supplier_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Supplier" ("createdAt", "currency", "id", "method", "moq", "name", "productId", "questions", "reliability", "reviewsSummary", "risks", "shippingCost", "shippingDaysMax", "shippingDaysMin", "shippingOptions", "sourceId", "taskId", "unitPrice", "unverifiedFacts", "updatedAt", "url", "verification", "verifiedFacts") SELECT "createdAt", "currency", "id", "method", "moq", "name", "productId", "questions", "reliability", "reviewsSummary", "risks", "shippingCost", "shippingDaysMax", "shippingDaysMin", "shippingOptions", "sourceId", "taskId", "unitPrice", "unverifiedFacts", "updatedAt", "url", "verification", "verifiedFacts" FROM "Supplier";
DROP TABLE "Supplier";
ALTER TABLE "new_Supplier" RENAME TO "Supplier";
CREATE INDEX "Supplier_productId_idx" ON "Supplier"("productId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "PricePoint_productId_kind_idx" ON "PricePoint"("productId", "kind");

-- CreateIndex
CREATE INDEX "ApiCache_expiresAt_idx" ON "ApiCache"("expiresAt");
