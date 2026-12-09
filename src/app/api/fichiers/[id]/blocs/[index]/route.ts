import type { NextRequest } from "next/server";
import { attachmentService } from "@/lib/attachments/attachment-service";
import { attachmentResponse } from "@/lib/attachments/http";
import { chunkBytes } from "@/lib/attachments/rules";
import { allowsWrite, json, reportFailure, resolveActor } from "@/lib/conversation/web-api";
import { getPrisma } from "@/lib/prisma";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string; index: string }> }) {
  if (!allowsWrite(request)) return json({ status: "forbidden" }, 403);
  const { id, index } = await params;
  const declared = Number(request.headers.get("content-length"));
  if (!/^\d{1,3}$/.test(index) || (Number.isFinite(declared) && declared > chunkBytes)) {
    return json({ status: "error", error: "invalid_input" }, 400);
  }
  try {
    const body = new Uint8Array(await request.arrayBuffer());
    if (body.byteLength > chunkBytes) return json({ status: "error", error: "invalid_input" }, 400);
    const { actor } = await resolveActor(request);
    return attachmentResponse(await attachmentService(getPrisma()).putChunk(actor, id, Number(index), body));
  } catch (error) {
    return reportFailure("attachments_chunk", error);
  }
}
