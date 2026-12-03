-- CreateTable
CREATE TABLE "feed_sources" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "categorySlug" TEXT,
    "permission" TEXT NOT NULL,
    "addedBy" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastFetchedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feed_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feed_items" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "guid" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "link" TEXT NOT NULL,
    "summary" TEXT,
    "publishedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feed_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "feed_sources_url_key" ON "feed_sources"("url");

-- CreateIndex
CREATE INDEX "feed_items_status_idx" ON "feed_items"("status");

-- CreateIndex
CREATE UNIQUE INDEX "feed_items_sourceId_guid_key" ON "feed_items"("sourceId", "guid");

-- AddForeignKey
ALTER TABLE "feed_items" ADD CONSTRAINT "feed_items_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "feed_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

