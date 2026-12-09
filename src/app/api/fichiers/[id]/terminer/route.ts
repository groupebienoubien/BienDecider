import type { NextRequest } from "next/server";
import { attachmentService } from "@/lib/attachments/attachment-service";
import { attachmentResponse } from "@/lib/attachments/http";
import { allowsWrite, json, reportFailure, resolveActor } from "@/lib/conversation/web-api";
import { getPrisma } from "@/lib/prisma";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!allowsWrite(request)) return json({ status: "forbidden" }, 403);
  try {
    const { actor } = await resolveActor(request);
    return attachmentResponse(await attachmentService(getPrisma()).finish(actor, (await params).id));
  } catch (error) {
    return reportFailure("attachments_finish", error);
  }
}
