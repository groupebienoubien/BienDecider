import type { NextRequest } from "next/server";
import { submitSimulatedWhatsApp } from "@/lib/conversation/whatsapp-simulator";

export async function POST(request: NextRequest) {
  return submitSimulatedWhatsApp(request);
}