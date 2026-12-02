// Persistence for the import pipeline. The only place ingest touches Prisma.

import prisma from './client'

export const findCategoryIds = async () =>
  new Map((await prisma.opportunityCategory.findMany({ select: { id: true, slug: true } })).map((c) => [c.slug, c.id]))

export const findByDedupeKey = (dedupeKey: string) =>
  prisma.opportunity.findUnique({
    where: { dedupeKey },
    select: { id: true, slug: true, contentHash: true, verificationStatus: true },
  })

export const slugTaken = async (slug: string) => !!(await prisma.opportunity.findUnique({ where: { slug }, select: { id: true } }))

export const allApplicationUrls = () =>
  prisma.opportunity.findMany({ where: { status: { not: 'ARCHIVED' } }, select: { slug: true, applicationUrl: true, dedupeKey: true } })

type Data = Parameters<typeof prisma.opportunity.create>[0]['data']

/** Writes the record and its audit entry together. */
export async function createWithAudit(data: Data, source: string) {
  return prisma.$transaction(async (tx) => {
    const row = await tx.opportunity.create({ data, select: { id: true, slug: true } })
    await tx.auditLog.create({
      data: { action: 'IMPORT_CREATE', entity: 'Opportunity', entityId: row.id, diff: JSON.stringify({ source }) },
    })
    return row
  })
}

export async function updateWithAudit(id: string, data: Partial<Data>, source: string, previousHash: string | null) {
  return prisma.$transaction(async (tx) => {
    const row = await tx.opportunity.update({ where: { id }, data, select: { id: true, slug: true } })
    await tx.auditLog.create({
      data: {
        action: 'IMPORT_UPDATE',
        entity: 'Opportunity',
        entityId: id,
        diff: JSON.stringify({ source, previousHash, newHash: data.contentHash }),
      },
    })
    return row
  })
}
