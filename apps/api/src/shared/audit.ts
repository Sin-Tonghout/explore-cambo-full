import type { DbClient } from './prisma.js';
import type { Prisma } from '../generated/prisma/client.js';

export interface AuditEventInput {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  requestId?: string;
  metadata?: Prisma.InputJsonValue;
}

export async function recordAuditLog(prisma: DbClient, event: AuditEventInput): Promise<void> {
  await prisma.auditLog.create({
    data: {
      actorId: event.actorId ?? null,
      action: event.action,
      entityType: event.entityType,
      entityId: event.entityId ?? null,
      requestId: event.requestId ?? null,
      metadata: event.metadata,
    },
  });
}
