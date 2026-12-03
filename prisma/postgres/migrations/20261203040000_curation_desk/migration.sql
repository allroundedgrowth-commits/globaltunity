-- AlterTable
ALTER TABLE "opportunities" ADD COLUMN     "linkCheckedAt" TIMESTAMP(3),
ADD COLUMN     "linkNote" TEXT,
ADD COLUMN     "linkStatus" TEXT;

-- CreateTable
CREATE TABLE "search_misses" (
    "id" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_misses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "search_misses_query_key" ON "search_misses"("query");

-- CreateIndex
CREATE INDEX "search_misses_lastSeenAt_idx" ON "search_misses"("lastSeenAt");

-- CreateIndex
CREATE INDEX "opportunities_linkCheckedAt_idx" ON "opportunities"("linkCheckedAt");

