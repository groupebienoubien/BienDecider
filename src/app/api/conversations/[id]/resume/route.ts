import type { NextRequest } from "next/server";
import { workspaceAction } from "@/lib/conversation/web-api";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return workspaceAction(request, (await params).id, "resume");
}
