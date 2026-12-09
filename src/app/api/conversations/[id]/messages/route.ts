import type { NextRequest } from "next/server";
import { submitMessage } from "@/lib/conversation/web-api";

export const maxDuration = 30;

export async function POST(request: NextRequest, { params }: RouteContext<"/api/conversations/[id]/messages">) {
  return submitMessage(request, (await params).id);
}
