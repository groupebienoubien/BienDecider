import type { NextRequest } from "next/server";
import { readConversation } from "@/lib/conversation/web-api";

export async function GET(request: NextRequest, { params }: RouteContext<"/api/conversations/[id]">) {
  return readConversation(request, (await params).id);
}
