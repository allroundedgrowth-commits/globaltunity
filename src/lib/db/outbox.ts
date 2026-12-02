import prisma from './client'

export const writeOutbox = (m: { to: string; subject: string; text: string }) =>
  prisma.emailOutbox.create({ data: m, select: { id: true } })

/** Latest message to an address. Development and tests only. */
export const latestOutbox = (to: string) =>
  prisma.emailOutbox.findFirst({ where: { to }, orderBy: { createdAt: 'desc' } })
