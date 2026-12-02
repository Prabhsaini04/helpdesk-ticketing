/**
 * Content-sniffing by magic bytes (RISK-HLP-001 compensating control,
 * threat model) — never trust the client-declared Content-Type/extension.
 * `text/plain` and `text/csv` have no reliable binary signature; for those
 * two, sniffing falls back to "decodes as valid UTF-8 with no NUL bytes"
 * (an inherent limitation of plain-text formats, documented here rather
 * than silently assumed).
 */
export const ALLOWED_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/zip",
] as const;

export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

function matchesBytes(buf: Uint8Array, offset: number, bytes: number[]): boolean {
  if (buf.length < offset + bytes.length) return false;
  return bytes.every((b, i) => buf[offset + i] === b);
}

function looksLikeText(buf: Uint8Array): boolean {
  if (buf.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(buf);
    return true;
  } catch {
    return false;
  }
}

export function sniffMimeType(buf: Uint8Array): AllowedMimeType | null {
  if (matchesBytes(buf, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (matchesBytes(buf, 0, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (
    matchesBytes(buf, 0, [0x52, 0x49, 0x46, 0x46]) && // "RIFF"
    matchesBytes(buf, 8, [0x57, 0x45, 0x42, 0x50]) // "WEBP"
  ) {
    return "image/webp";
  }
  if (matchesBytes(buf, 0, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf"; // "%PDF-"
  if (
    matchesBytes(buf, 0, [0x50, 0x4b, 0x03, 0x04]) ||
    matchesBytes(buf, 0, [0x50, 0x4b, 0x05, 0x06]) ||
    matchesBytes(buf, 0, [0x50, 0x4b, 0x07, 0x08])
  ) {
    return "application/zip";
  }
  // text/plain and text/csv are indistinguishable by magic bytes alone;
  // caller decides which label to store based on the declared type, only
  // after confirming the content actually looks like text.
  if (looksLikeText(buf)) return null; // signal "is text" via the caller's declaredType check
  return null;
}

/** Validates a declared MIME type against the sniffed content. For the two
 * text types, falls back to looksLikeText since there's no magic-byte
 * signature for plain text. */
export function validateAttachment(buf: Uint8Array, declaredType: string): AllowedMimeType | null {
  const sniffed = sniffMimeType(buf);
  if (sniffed) return sniffed;
  if ((declaredType === "text/plain" || declaredType === "text/csv") && looksLikeText(buf)) {
    return declaredType;
  }
  return null;
}
