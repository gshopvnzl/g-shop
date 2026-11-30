"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { safe } from "@/lib/errors";
import { documentSchema, formToObject } from "@/lib/validators";
import { audit } from "@/services/audit.service";
import { removeFile } from "@/lib/storage";

export async function addDocument(orderId: string, formData: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const d = documentSchema.parse(formToObject(formData));
    await prisma.$transaction(async (tx) => {
      const doc = await tx.document.create({
        data: {
          orderId,
          type: d.type,
          name: d.name,
          url: d.fileUrl,
          fileKey: d.fileKey,
          mimeType: d.fileMime ?? null,
          sizeBytes: d.fileSize ?? null,
          visibleToClient: d.visibleToClient,
        },
      });
      await audit(tx, { actorId: admin.id, action: "document.created", entity: "Document", entityId: doc.id, after: { orderId, type: d.type } });
    });
    revalidatePath(`/admin/orders/${orderId}`);
  });
}

export async function deleteDocument(documentId: string) {
  return safe(async () => {
    const admin = await requireAdmin();
    const doc = await prisma.document.findUniqueOrThrow({ where: { id: documentId } });
    await prisma.$transaction(async (tx) => {
      await tx.document.delete({ where: { id: documentId } });
      await audit(tx, { actorId: admin.id, action: "document.deleted", entity: "Document", entityId: documentId });
    });
    await removeFile(doc.fileKey);
    revalidatePath(`/admin/orders/${doc.orderId}`);
  });
}

export async function toggleDocumentVisibility(documentId: string) {
  return safe(async () => {
    await requireAdmin();
    const doc = await prisma.document.findUniqueOrThrow({ where: { id: documentId } });
    await prisma.document.update({ where: { id: documentId }, data: { visibleToClient: !doc.visibleToClient } });
    revalidatePath(`/admin/orders/${doc.orderId}`);
  });
}
