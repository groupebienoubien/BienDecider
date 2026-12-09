import { redirect } from "next/navigation";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { currentAccount } from "@/lib/auth/current";
import { matchingService } from "@/lib/matching/matching-service";
import { getPrisma } from "@/lib/prisma";
import { getSiteVisitor } from "@/lib/site/visitor";
import { ConversationWorkspace } from "./workspace";

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ conversation?: string; corriger?: string; bloc?: string; titreBloc?: string }>;
}) {
  const [{ id: projectId }, { conversation: conversationId, corriger, bloc, titreBloc }, visitor] = await Promise.all([params, searchParams, getSiteVisitor()]);
  if (visitor.kind === "developer") redirect("/non-disponible");
  const account = visitor.kind === "entrepreneur" ? await currentAccount() : null;
  const developers = account ? await matchingService(getPrisma()).projectSummary(account.userId, projectId) : null;
  return (
    <div className="web-chat bg-paper">
      <SiteHeader variant="workspace" visitor={visitor} />
      <ConversationWorkspace access={visitor.kind === "entrepreneur" ? "account" : "guest"} conversationId={conversationId ?? ""} correction={corriger ? { fieldKey: corriger, blockId: bloc, blockTitle: titreBloc === "1" } : undefined} developers={developers ?? undefined} projectId={projectId} />
      <SiteFooter />
    </div>
  );
}
