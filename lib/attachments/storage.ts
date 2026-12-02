import { randomUUID } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";

/** Storage directory outside the web root (REQ-006, RISK-HLP-001). Never
 * served as a static/public path — see app/api/attachments/[id]/download. */
function storageDir(): string {
  return process.env.ATTACHMENT_STORAGE_DIR ?? path.join(process.cwd(), "storage", "attachments");
}

/** Randomized UUID filename, never the original filename, so a path never
 * reveals or reuses client-supplied input. */
export async function saveAttachment(buf: Uint8Array): Promise<string> {
  const dir = storageDir();
  await mkdir(dir, { recursive: true });
  const storedFilename = randomUUID();
  await writeFile(path.join(dir, storedFilename), buf);
  return storedFilename;
}

export async function readAttachment(storedFilename: string): Promise<Buffer> {
  // storedFilename is always a server-generated UUID (never client input),
  // so there is no path-traversal surface here — still resolved via
  // path.join + the fixed storage dir rather than string concatenation.
  return readFile(path.join(storageDir(), storedFilename));
}
