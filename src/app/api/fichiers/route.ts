import type { NextRequest } from "next/server";
import { attachmentService } from "@/lib/attachments/attachment-service";
import { attachmentResponse } from "@/lib/attachments/http";
import { allowsWrite, json, reportFailure, resolveActor } from "@/lib/conversation/web-api";
import { getPrisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const context = request.nextUrl.searchParams.get("contexte");
  if (context !== "projet" && context !== "profil") return json({ status: "not_found" }, 404);
  try {
    const { actor } = await resolveActor(request);
    const documents = await attachmentService(getPrisma()).list(actor, context === "projet"
      ? { context: "project", projectId: request.nextUrl.searchParams.get("projet") ?? "" } : { context: "profile" });
    return documents ? json({ status: "ok", documents }) : json({ status: "not_found" }, 404);
  } catch (error) {
    return reportFailure("attachments_list", error);
  }
}

export async function POST(request: NextRequest) {
  if (!allowsWrite(request)) return json({ status: "forbidden" }, 403);
  let input: unknown;
  try { input = await request.json(); } catch { return json({ status: "error", error: "invalid_input" }, 400); }
  try {
    const { actor } = await resolveActor(request);
    return attachmentResponse(await attachmentService(getPrisma()).begin(actor, input), 201);
  } catch (error) {
    return reportFailure("attachments_begin", error);
  }
}
