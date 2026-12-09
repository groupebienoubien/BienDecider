import { redirect } from "next/navigation";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { getSiteVisitor } from "@/lib/site/visitor";
import { ConversationWorkspace } from "./workspace";

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ conversation?: string }>;
}) {
  const [{ id: projectId }, { conversation: conversationId }, visitor] = await Promise.all([params, searchParams, getSiteVisitor()]);
  if (visitor.kind === "developer") redirect("/non-disponible");
  return (
    <div className="web-chat bg-paper">
      <SiteHeader variant="workspace" visitor={visitor} />
      <ConversationWorkspace access={visitor.kind === "entrepreneur" ? "account" : "guest"} conversationId={conversationId ?? ""} projectId={projectId} />
      <SiteFooter />
    </div>
  );
}
