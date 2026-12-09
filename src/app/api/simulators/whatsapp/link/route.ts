import type { NextRequest } from "next/server";
import { linkSimulatedWhatsApp } from "@/lib/conversation/whatsapp-simulator";

export async function POST(request: NextRequest) {
  return linkSimulatedWhatsApp(request);
}
