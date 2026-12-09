import type { NextRequest } from "next/server";
import { attachmentService } from "@/lib/attachments/attachment-service";
import { attachmentResponse } from "@/lib/attachments/http";
import { contentDisposition } from "@/lib/attachments/rules";
import { allowsWrite, json, reportFailure, resolveActor } from "@/lib/conversation/web-api";
import { getPrisma } from "@/lib/prisma";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { actor } = await resolveActor(request);
    const file = await attachmentService(getPrisma()).download(actor, (await params).id);
    if (!file) return json({ status: "not_found" }, 404);
    // Always downloaded, never rendered or executed inside the application.
    return new Response(new Uint8Array(file.data), {
      headers: {
        "Content-Type": file.mimeType,
        "Content-Length": String(file.data.byteLength),
        "Content-Disposition": contentDisposition(file.name),
        "Content-Security-Policy": "sandbox; default-src 'none'",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return reportFailure("attachments_download", error);
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!allowsWrite(request)) return json({ status: "forbidden" }, 403);
  try {
    const { actor } = await resolveActor(request);
    return attachmentResponse(await attachmentService(getPrisma()).remove(actor, (await params).id));
  } catch (error) {
    return reportFailure("attachments_delete", error);
  }
}
