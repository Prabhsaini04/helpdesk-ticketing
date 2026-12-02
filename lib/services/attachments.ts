import { prisma } from "../prisma.ts";
import { saveAttachment, readAttachment } from "../attachments/storage.ts";
import { validateAttachment } from "../attachments/mimeSniff.ts";

export const MAX_FILES_PER_POST = 3;
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

export class AttachmentValidationError extends Error {}

export async function createAttachments(commentId: string, files: File[], uploadedById: string) {
  if (files.length > MAX_FILES_PER_POST) {
    throw new AttachmentValidationError(`At most ${MAX_FILES_PER_POST} files per post`);
  }

  const created = [];
  for (const file of files) {
    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new AttachmentValidationError(`${file.name} exceeds the 10 MB limit`);
    }
    const buf = new Uint8Array(await file.arrayBuffer());
    const sniffed = validateAttachment(buf, file.type);
    if (!sniffed) {
      throw new AttachmentValidationError(`${file.name} is not an allowed file type`);
    }

    const storedFilename = await saveAttachment(buf);
    const attachment = await prisma.attachment.create({
      data: {
        commentId,
        storedFilename,
        originalFilename: file.name,
        mimeType: sniffed,
        sizeBytes: file.size,
        uploadedById,
      },
    });
    created.push(attachment);
  }
  return created;
}

function attachmentForDownloadQuery(id: string) {
  return prisma.attachment.findUnique({
    where: { id },
    include: { comment: { select: { ticketId: true, visibility: true } } },
  });
}

export async function getAttachmentForDownload(id: string): Promise<{
  attachment: Awaited<ReturnType<typeof attachmentForDownloadQuery>>;
  ticketId: string | null;
} | null> {
  const attachment = await attachmentForDownloadQuery(id);
  if (!attachment) return null;
  return { attachment, ticketId: attachment.comment.ticketId };
}

export async function readAttachmentFile(storedFilename: string): Promise<Buffer> {
  return readAttachment(storedFilename);
}
