/*
  Warnings:

  - You are about to drop the column `confidence` on the `Product` table. All the data in the column will be lost.
  - You are about to drop the column `report` on the `Product` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Approval" ADD COLUMN "executedAt" DATETIME;
ALTER TABLE "Approval" ADD COLUMN "outcome" TEXT;

-- CreateTable
CREATE TABLE "TaskDependency" (
    "taskId" TEXT NOT NULL,
    "dependsOnId" TEXT NOT NULL,

    PRIMARY KEY ("taskId", "dependsOnId"),
    CONSTRAINT "TaskDependency_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TaskDependency_dependsOnId_fkey" FOREIGN KEY ("dependsOnId") REFERENCES "Task" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Fact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "statement" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "confidence" TEXT NOT NULL DEFAULT 'unknown',
    "topic" TEXT NOT NULL DEFAULT 'other',
    "sourceId" TEXT,
    "productId" TEXT,
    "taskId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Fact_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Fact_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Fact_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Supplier" (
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
    "taskId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Supplier_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Supplier_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AdConcept" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT,
    "title" TEXT NOT NULL,
    "platform" TEXT NOT NULL DEFAULT 'tiktok',
    "audience" TEXT NOT NULL,
    "hook" TEXT NOT NULL,
    "problem" TEXT NOT NULL,
    "solution" TEXT NOT NULL,
    "demo" TEXT NOT NULL,
    "cta" TEXT NOT NULL,
    "rationale" TEXT NOT NULL,
    "script" TEXT NOT NULL DEFAULT '[]',
    "adCopy" TEXT NOT NULL DEFAULT '',
    "risks" TEXT NOT NULL DEFAULT '[]',
    "taskId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AdConcept_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AdConcept_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL DEFAULT '',
    "data" TEXT NOT NULL,
    "productId" TEXT,
    "taskId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Report_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Report_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "category" TEXT,
    "problem" TEXT,
    "audience" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "retailPrice" REAL,
    "retailSourceId" TEXT,
    "costPrice" REAL,
    "costSourceId" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "demand" TEXT NOT NULL DEFAULT 'unknown',
    "demandBasis" TEXT NOT NULL DEFAULT 'hypothesis',
    "competition" TEXT NOT NULL DEFAULT 'unknown',
    "competitionBasis" TEXT NOT NULL DEFAULT 'hypothesis',
    "score" INTEGER,
    "scoreBreakdown" TEXT,
    "scoreRationale" TEXT NOT NULL DEFAULT '',
    "advantages" TEXT NOT NULL DEFAULT '[]',
    "risks" TEXT NOT NULL DEFAULT '[]',
    "competitors" TEXT NOT NULL DEFAULT '[]',
    "imageUrl" TEXT,
    "taskId" TEXT,
    "researchedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Product_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Product" ("audience", "category", "createdAt", "description", "id", "imageUrl", "name", "problem", "researchedAt", "status", "updatedAt") SELECT "audience", "category", "createdAt", "description", "id", "imageUrl", "name", "problem", "researchedAt", "status", "updatedAt" FROM "Product";
DROP TABLE "Product";
ALTER TABLE "new_Product" RENAME TO "Product";
CREATE INDEX "Product_status_idx" ON "Product"("status");
CREATE INDEX "Product_score_idx" ON "Product"("score");
CREATE TABLE "new_Source" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "url" TEXT NOT NULL,
    "title" TEXT,
    "method" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ok',
    "httpStatus" INTEGER,
    "dataType" TEXT NOT NULL DEFAULT 'other',
    "reliability" TEXT NOT NULL DEFAULT 'unknown',
    "data" TEXT,
    "excerpt" TEXT,
    "retrievedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "taskId" TEXT,
    "productId" TEXT,
    CONSTRAINT "Source_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Source_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Source" ("data", "id", "method", "productId", "reliability", "retrievedAt", "taskId", "title", "url") SELECT "data", "id", "method", "productId", "reliability", "retrievedAt", "taskId", "title", "url" FROM "Source";
DROP TABLE "Source";
ALTER TABLE "new_Source" RENAME TO "Source";
CREATE INDEX "Source_taskId_idx" ON "Source"("taskId");
CREATE INDEX "Source_productId_idx" ON "Source"("productId");
CREATE TABLE "new_Task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "kind" TEXT NOT NULL DEFAULT 'custom',
    "agentId" TEXT,
    "parentId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "priority" INTEGER NOT NULL DEFAULT 1,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "currentStep" TEXT,
    "input" TEXT NOT NULL DEFAULT '{}',
    "result" TEXT,
    "error" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "dedupeKey" TEXT,
    "lockedBy" TEXT,
    "heartbeatAt" DATETIME,
    "nextRunAt" DATETIME,
    "cancelRequested" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Task_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Task_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Task" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Task" ("agentId", "attempts", "completedAt", "createdAt", "currentStep", "dedupeKey", "description", "error", "id", "input", "maxAttempts", "parentId", "priority", "progress", "result", "startedAt", "status", "title", "updatedAt") SELECT "agentId", "attempts", "completedAt", "createdAt", "currentStep", "dedupeKey", "description", "error", "id", "input", "maxAttempts", "parentId", "priority", "progress", "result", "startedAt", "status", "title", "updatedAt" FROM "Task";
DROP TABLE "Task";
ALTER TABLE "new_Task" RENAME TO "Task";
CREATE UNIQUE INDEX "Task_dedupeKey_key" ON "Task"("dedupeKey");
CREATE INDEX "Task_status_priority_createdAt_idx" ON "Task"("status", "priority", "createdAt");
CREATE INDEX "Task_agentId_status_idx" ON "Task"("agentId", "status");
CREATE INDEX "Task_parentId_idx" ON "Task"("parentId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "TaskDependency_dependsOnId_idx" ON "TaskDependency"("dependsOnId");

-- CreateIndex
CREATE INDEX "Fact_productId_idx" ON "Fact"("productId");

-- CreateIndex
CREATE INDEX "Fact_taskId_idx" ON "Fact"("taskId");

-- CreateIndex
CREATE INDEX "Supplier_productId_idx" ON "Supplier"("productId");

-- CreateIndex
CREATE INDEX "AdConcept_productId_idx" ON "AdConcept"("productId");

-- CreateIndex
CREATE INDEX "Report_kind_createdAt_idx" ON "Report"("kind", "createdAt");

-- CreateIndex
CREATE INDEX "Report_productId_idx" ON "Report"("productId");

-- Stage 2 status vocabulary: "working" -> "running"; "idle"/"interrupted" -> "queued"
UPDATE "Task" SET "status" = 'running' WHERE "status" = 'working';
UPDATE "Task" SET "status" = 'queued' WHERE "status" IN ('idle', 'interrupted');
