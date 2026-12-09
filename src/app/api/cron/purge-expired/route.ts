import { NextResponse } from "next/server";
import { allowsPurge, purgeExpiredWhatsApp } from "@/lib/conversation/purge.mts";
import { getPrisma } from "@/lib/prisma";
import { reportFailure } from "@/lib/conversation/web-api";

export async function GET(request: Request) {
  if (!allowsPurge(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ status: "unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json(await purgeExpiredWhatsApp(getPrisma()), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return reportFailure("purge_expired", error);
  }
}
