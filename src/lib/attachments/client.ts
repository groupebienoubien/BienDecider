import { errorMessages, type AttachmentError } from "./rules";

export class UploadError extends Error {
  constructor(readonly code: AttachmentError) {
    super(errorMessages[code]);
  }
}

async function call(url: string, init: RequestInit) {
  let response: Response;
  try {
    response = await fetch(url, { ...init, cache: "no-store" });
  } catch {
    throw new UploadError("network");
  }
  const body = await response.json().catch(() => null) as { status?: string; error?: AttachmentError } | null;
  if (!response.ok) {
    throw new UploadError(body?.error && body.error in errorMessages ? body.error : response.status === 404 ? "not_found" : "internal_error");
  }
  return body ?? {};
}

export type UploadTarget =
  | { context: "project"; projectId: string }
  | { context: "profile"; confirmShared: boolean }
  | { context: "thread"; interestId: string };

// Sends the file in blocks below the hosting request limit; each block can be retried once.
export async function uploadFile(file: File, target: UploadTarget, onProgress?: (ratio: number) => void) {
  const begun = await call("/api/fichiers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...target, name: file.name, size: file.size }),
  }) as { id: string; chunkSize: number; chunks: number };
  for (let index = 0; index < begun.chunks; index += 1) {
    const body = file.slice(index * begun.chunkSize, (index + 1) * begun.chunkSize);
    const send = () => call(`/api/fichiers/${begun.id}/blocs/${index}`, {
      method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body,
    });
    try { await send(); } catch (error) {
      if (!(error instanceof UploadError) || error.code !== "network") throw error;
      await send();
    }
    onProgress?.((index + 1) / begun.chunks);
  }
  await call(`/api/fichiers/${begun.id}/terminer`, { method: "POST" });
  return begun.id;
}

export async function deleteFile(id: string) {
  return call(`/api/fichiers/${id}`, { method: "DELETE" }) as Promise<{ sharedCopies?: number }>;
}

export function errorText(error: unknown) {
  return error instanceof UploadError ? error.message : errorMessages.internal_error;
}
