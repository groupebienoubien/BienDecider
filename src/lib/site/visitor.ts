import { cookies } from "next/headers";
import { isAdminEmail } from "../admin/access.ts";
import { currentAccount } from "../auth/current.ts";
import { guestSecret } from "../conversation/guest-session.mts";
import { projectService, type ProjectActor, type ProjectSummary } from "../conversation/project-service.mts";
import { getPrisma } from "../prisma";

export type { ProjectSummary };
export type SiteVisitor =
  | { kind: "guest"; currentProject?: ProjectSummary }
  | { kind: "entrepreneur" | "developer"; name: string; email: string; admin: boolean; currentProject?: ProjectSummary };

export async function getSiteVisitor(): Promise<SiteVisitor> {
  const account = await currentAccount();
  if (account?.user.role === "developer") {
    return { kind: "developer", name: account.user.name, email: account.user.email, admin: isAdminEmail(account.user.email) };
  }
  const secret = account ? undefined : guestSecret(await cookies());
  const actor: ProjectActor | null = account
    ? { kind: "user", userId: account.userId }
    : secret ? { kind: "guest", secret } : null;
  if (!actor) return { kind: "guest" };

  try {
    const currentProject = await projectService(getPrisma()).latestFor(actor) ?? undefined;
    return account
      ? { kind: "entrepreneur", name: account.user.name, email: account.user.email, admin: isAdminEmail(account.user.email), currentProject }
      : { kind: "guest", currentProject };
  } catch (error) {
    console.error("Current project lookup failed", { errorType: error instanceof Error ? error.name : typeof error });
    throw new Error("Impossible de vérifier si un projet peut être repris.");
  }
}

export function projectHref({ projectId, conversationId }: Pick<ProjectSummary, "projectId" | "conversationId">) {
  return `/projets/${projectId}?conversation=${conversationId}`;
}