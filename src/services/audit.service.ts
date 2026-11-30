import type { Prisma } from "@prisma/client";

type AuditInput = {
  actorId?: string | null;
  actorType?: "ADMIN" | "CLIENT" | "CLIENT_TOKEN" | "SYSTEM";
  action: string;
  entity: string;
  entityId: string;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
  ip?: string;
};

export function audit(tx: Prisma.TransactionClient, i: AuditInput) {
  return tx.auditLog.create({
    data: {
      actorId: i.actorId ?? null,
      actorType: i.actorType ?? (i.actorId ? "ADMIN" : "SYSTEM"),
      action: i.action,
      entity: i.entity,
      entityId: i.entityId,
      before: i.before,
      after: i.after,
      ip: i.ip,
    },
  });
}
