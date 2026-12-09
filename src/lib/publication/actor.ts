import "server-only";
import { cookies } from "next/headers";
import { currentAccount } from "../auth/current.ts";
import { guestSecret } from "../conversation/guest-session.mts";
import type { ProjectActor } from "../conversation/project-service.mts";

export async function currentPublicationActor(): Promise<ProjectActor | null> {
  const account = await currentAccount();
  if (account) return { kind: "user", userId: account.userId };
  const secret = guestSecret(await cookies());
  return secret ? { kind: "guest", secret } : null;
}
