import type { NextRequest } from "next/server";
import { recordSimulatedWhatsAppConsent } from "@/lib/conversation/whatsapp-simulator";

export async function POST(request: NextRequest) {
  return recordSimulatedWhatsAppConsent(request);
}
