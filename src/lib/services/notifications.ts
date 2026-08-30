import { db } from '@/lib/db'

export interface NotifItem {
  id: string
  type: string
  title: string
  href: string | null
  read: boolean
  createdAt: Date
}

function view(n: {
  id: string
  type: string
  payload: unknown
  status: string
  createdAt: Date
}): NotifItem {
  const p = (n.payload ?? {}) as Record<string, unknown>
  return {
    id: n.id,
    type: n.type,
    title: typeof p.title === 'string' ? p.title : n.type,
    href: typeof p.href === 'string' ? p.href : null,
    read: n.status === 'read',
    createdAt: n.createdAt,
  }
}

export async function listMine(userId: string): Promise<NotifItem[]> {
  const rows = await db.notification.findMany({
    where: { recipientId: userId, channel: 'inapp' },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
  return rows.map(view)
}

export async function countUnread(userId: string): Promise<number> {
  return db.notification.count({
    where: { recipientId: userId, channel: 'inapp', status: { not: 'read' } },
  })
}

export async function markRead(id: string, userId: string): Promise<void> {
  await db.notification.updateMany({
    where: { id, recipientId: userId },
    data: { status: 'read', readAt: new Date() },
  })
}

export async function markAllRead(userId: string): Promise<void> {
  await db.notification.updateMany({
    where: { recipientId: userId, channel: 'inapp', status: { not: 'read' } },
    data: { status: 'read', readAt: new Date() },
  })
}
