import { cookies } from "next/headers";
import { guestSecret } from "../conversation/guest-session.mts";
import { projectService, type ProjectSummary } from "../conversation/project-service.mts";
import { getPrisma } from "../prisma";

export type { ProjectSummary };
export type SiteVisitor = { kind: "guest"; currentProject?: ProjectSummary };

export async function getSiteVisitor(): Promise<SiteVisitor> {
  const secret = guestSecret(await cookies());
  if (!secret) return { kind: "guest" };

  try {
    const currentProject = await projectService(getPrisma()).latestForSession(secret);
    return currentProject ? { kind: "guest", currentProject } : { kind: "guest" };
  } catch (error) {
    console.error("Guest project lookup failed", { errorType: error instanceof Error ? error.name : typeof error });
    throw new Error("Impossible de vérifier si un projet peut être repris.");
  }
}

export function projectHref({ projectId, conversationId }: Pick<ProjectSummary, "projectId" | "conversationId">) {
  return `/projets/${projectId}?conversation=${conversationId}`;
}
