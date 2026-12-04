-- CreateTable
CREATE TABLE "application_campaigns" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "opportunityId" TEXT NOT NULL,
    "createdByUserId" TEXT,
    "title" TEXT NOT NULL,
    "instructions" TEXT,
    "questionsJson" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "opensAt" TIMESTAMP(3) NOT NULL,
    "closesAt" TIMESTAMP(3) NOT NULL,
    "consentVersion" TEXT NOT NULL DEFAULT 'campaign-consent-v1',
    "retentionDays" INTEGER NOT NULL DEFAULT 180,
    "paidAt" TIMESTAMP(3),
    "activePurchaseId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "application_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_purchases" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "initiatedByUserId" TEXT,
    "reference" TEXT NOT NULL,
    "productCode" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "checkoutUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaign_purchases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_submissions" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "answersJson" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "screeningVerdict" TEXT NOT NULL,
    "screeningJson" TEXT NOT NULL,
    "consentVersion" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "reviewedBy" TEXT,
    "decisionNote" TEXT,
    "withdrawnAt" TIMESTAMP(3),
    "purgeAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaign_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "application_campaigns_activePurchaseId_key" ON "application_campaigns"("activePurchaseId");

-- CreateIndex
CREATE INDEX "application_campaigns_opportunityId_idx" ON "application_campaigns"("opportunityId");

-- CreateIndex
CREATE INDEX "application_campaigns_organizationId_status_idx" ON "application_campaigns"("organizationId", "status");

-- CreateIndex
CREATE INDEX "application_campaigns_status_opensAt_closesAt_idx" ON "application_campaigns"("status", "opensAt", "closesAt");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_purchases_reference_key" ON "campaign_purchases"("reference");

-- CreateIndex
CREATE INDEX "campaign_purchases_campaignId_status_idx" ON "campaign_purchases"("campaignId", "status");

-- CreateIndex
CREATE INDEX "campaign_submissions_campaignId_status_idx" ON "campaign_submissions"("campaignId", "status");

-- CreateIndex
CREATE INDEX "campaign_submissions_userId_createdAt_idx" ON "campaign_submissions"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "campaign_submissions_purgeAt_status_idx" ON "campaign_submissions"("purgeAt", "status");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_submissions_campaignId_userId_key" ON "campaign_submissions"("campaignId", "userId");

-- AddForeignKey
ALTER TABLE "application_campaigns" ADD CONSTRAINT "application_campaigns_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_campaigns" ADD CONSTRAINT "application_campaigns_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "opportunities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_campaigns" ADD CONSTRAINT "application_campaigns_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_purchases" ADD CONSTRAINT "campaign_purchases_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "application_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_purchases" ADD CONSTRAINT "campaign_purchases_initiatedByUserId_fkey" FOREIGN KEY ("initiatedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_submissions" ADD CONSTRAINT "campaign_submissions_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "application_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_submissions" ADD CONSTRAINT "campaign_submissions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
