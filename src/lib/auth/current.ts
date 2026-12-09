import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getPrisma } from "../prisma";
import { internalReturnPath } from "./return-to.ts";
import { accountSessionCookie, readSession } from "./session.ts";

export type AccountRole = "entrepreneur" | "developer";

export function accountSecret(store: { get(name: string): { value: string } | undefined }) {
  const value = store.get(accountSessionCookie)?.value;
  return value && /^[\w-]{43}$/.test(value) ? value : undefined;
}

export const currentAccount = cache(async () => {
  const secret = accountSecret(await cookies());
  if (!secret) return null;
  return readSession(getPrisma(), secret, new Date());
});

export function homeFor(role: AccountRole) {
  return role === "entrepreneur" ? "/projets" : "/compte";
}

export async function requireUser({ role, retour, motif = "connexion_requise" }: {
  role?: AccountRole;
  retour: string;
  motif?: string;
}) {
  const account = await currentAccount();
  if (!account) {
    const query = new URLSearchParams({ motif });
    const path = internalReturnPath(retour);
    if (path) query.set("retour", path);
    redirect(`/connexion?${query}`);
  }
  if (role && account.user.role !== role) redirect("/non-disponible");
  return account;
}
