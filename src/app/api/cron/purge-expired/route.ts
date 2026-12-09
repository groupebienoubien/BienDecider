import { NextResponse } from "next/server";
import { purgeMonitoring } from "@/lib/admin/monitoring";
import { purgeAbandonedAttachments } from "@/lib/attachments/attachment-service";
import { allowsPurge, purgeExpiredWhatsApp } from "@/lib/conversation/purge.mts";
import { getPrisma } from "@/lib/prisma";
import { reportFailure } from "@/lib/conversation/web-api";

export async function GET(request: Request) {
  if (!allowsPurge(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ status: "unauthorized" }, { status: 401 });
  }
  try {
    const whatsapp = await purgeExpiredWhatsApp(getPrisma());
    const abandonedAttachments = await purgeAbandonedAttachments(getPrisma());
    const monitoring = await purgeMonitoring(getPrisma());
    return NextResponse.json({ ...whatsapp, abandonedAttachments, monitoring }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return reportFailure("purge_expired", error);
  }
}
