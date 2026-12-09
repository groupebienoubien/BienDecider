export const maxFileBytes = 10_000_000;
export const maxFilesPerContext = 10;
export const chunkBytes = 3_000_000;
// Unfinished uploads and unsent thread drafts are purged after this delay.
export const abandonedAfterMs = 24 * 60 * 60 * 1000;
export const maxNameLength = 180;

export const formats = {
  pdf: { mimeType: "application/pdf", kind: "pdf" },
  docx: { mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", kind: "word" },
  xlsx: { mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", kind: "xl" },
  pptx: { mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation", kind: "ppt" },
  txt: { mimeType: "text/plain; charset=utf-8", kind: "text" },
  jpg: { mimeType: "image/jpeg", kind: "jpeg" },
  jpeg: { mimeType: "image/jpeg", kind: "jpeg" },
  png: { mimeType: "image/png", kind: "png" },
} as const;

export type Extension = keyof typeof formats;
export const acceptAttribute = Object.keys(formats).map((extension) => `.${extension}`).join(",");
export const formatsLabel = "PDF, DOCX, XLSX, PPTX, TXT, JPG ou PNG";

export function extensionOf(name: string): Extension | null {
  const match = /\.([A-Za-z0-9]+)$/.exec(name);
  const extension = match?.[1]?.toLowerCase();
  return extension && extension in formats ? extension as Extension : null;
}

// Keeps a readable display name without path separators or control characters.
export function cleanName(name: string) {
  const base = (name.split(/[\\/]/).pop() ?? "").replace(/[\u0000-\u001f\u007f"]/g, "").replace(/\s+/g, " ").trim();
  if (base.length <= maxNameLength) return base;
  const extension = extensionOf(base);
  const suffix = extension ? `.${extension}` : "";
  return base.slice(0, maxNameLength - suffix.length).trimEnd() + suffix;
}

export type DeclarationError = "invalid_name" | "invalid_type" | "empty" | "too_large";

export function checkDeclaration(file: { name: string; size: number }):
  { ok: true; name: string; extension: Extension } | { ok: false; error: DeclarationError } {
  const name = cleanName(file.name);
  if (!name || name.startsWith(".")) return { ok: false, error: "invalid_name" };
  const extension = extensionOf(name);
  if (!extension) return { ok: false, error: "invalid_type" };
  if (!Number.isInteger(file.size) || file.size <= 0) return { ok: false, error: "empty" };
  if (file.size > maxFileBytes) return { ok: false, error: "too_large" };
  return { ok: true, name, extension };
}

export function chunkCount(size: number) {
  return Math.ceil(size / chunkBytes);
}

export function expectedChunkSize(size: number, index: number) {
  const count = chunkCount(size);
  if (!Number.isInteger(index) || index < 0 || index >= count) return null;
  return index === count - 1 ? size - chunkBytes * (count - 1) : chunkBytes;
}

function startsWith(data: Uint8Array, signature: number[]) {
  return signature.every((byte, index) => data[index] === byte);
}

function containsAscii(data: Uint8Array, text: string) {
  return Buffer.from(data.buffer, data.byteOffset, data.byteLength).includes(text, 0, "latin1");
}

// Checks the real content, not the extension alone: the file must match its declared format.
export function contentMatches(extension: Extension, data: Uint8Array) {
  const kind = formats[extension].kind;
  switch (kind) {
    case "pdf":
      return startsWith(data, [0x25, 0x50, 0x44, 0x46, 0x2d]);
    case "png":
      return startsWith(data, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "jpeg":
      return startsWith(data, [0xff, 0xd8, 0xff]);
    case "word":
    case "xl":
    case "ppt":
      return startsWith(data, [0x50, 0x4b, 0x03, 0x04])
        && containsAscii(data, "[Content_Types].xml") && containsAscii(data, `${kind}/`);
    case "text":
      if (data.includes(0)) return false;
      try {
        new TextDecoder("utf-8", { fatal: true }).decode(data);
        return true;
      } catch {
        return false;
      }
  }
}

export function contentDisposition(name: string) {
  const fallback = name.replace(/[^\x20-\x7e]/g, "_").replace(/[\\"]/g, "_");
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

export function formatSize(size: number) {
  if (size < 1000) return `${size} o`;
  if (size < 1_000_000) return `${Math.round(size / 1000)} Ko`;
  return `${(size / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
}

export const errorMessages = {
  invalid_name: "Ce nom de fichier n’est pas valide.",
  invalid_type: `Format non accepté. Formats acceptés : ${formatsLabel}.`,
  empty: "Ce fichier est vide : il a été refusé.",
  too_large: "Ce fichier dépasse 10 Mo : il a été refusé.",
  limit_reached: `Limite atteinte : ${maxFilesPerContext} fichiers au maximum.`,
  confirmation_required: "Confirmez que ce document sera accessible aux entrepreneurs sollicités.",
  invalid_content: "Le contenu de ce fichier ne correspond pas à son format : il a été refusé.",
  incomplete: "L’envoi du fichier est incomplet. Réessayez.",
  thread_closed: "Cet échange est fermé.",
  not_found: "Ce fichier ou cet emplacement n’est plus disponible.",
  invalid_input: "Requête invalide.",
  internal_error: "Une erreur est survenue. Réessayez.",
  network: "La connexion a été interrompue. Réessayez.",
} as const;

export type AttachmentError = keyof typeof errorMessages;
