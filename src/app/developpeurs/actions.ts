"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/account/form";
import { currentAccount } from "@/lib/auth/current";
import { internalReturnPath } from "@/lib/auth/return-to";
import { accountEmailBaseUrl, accountEmailTransport } from "@/lib/email/transport";
import { matchingService } from "@/lib/matching/matching-service";
import { getPrisma } from "@/lib/prisma";

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function service() {
  const transport = accountEmailTransport();
  const appUrl = transport && accountEmailBaseUrl();
  return matchingService(getPrisma(), transport && appUrl ? { transport, appUrl } : null);
}

async function signedIn(retour: string) {
  const account = await currentAccount();
  if (!account) {
    const query = new URLSearchParams({ motif: "session_expiree" });
    const path = internalReturnPath(retour);
    if (path) query.set("retour", path);
    redirect(`/connexion?${query}`);
  }
  return account;
}

const expressErrors = {
  invalid_input: "Écrivez un message de présentation (2 000 caractères au plus).",
  not_found: "Cette fiche n’est plus disponible.",
  withdrawn: "Le porteur a retiré cette fiche : il n’est plus possible de se manifester.",
  not_developer: "Se manifester n’est pas disponible avec ce compte.",
  already_expressed: "Vous vous êtes déjà manifesté pour ce projet.",
  rate_limited: "Vous avez atteint la limite de 20 manifestations par jour. Réessayez demain.",
} as const;

export async function expressInterestAction(previous: FormState, formData: FormData): Promise<FormState> {
  const retour = text(formData, "retour");
  const account = await signedIn(retour);
  const token = text(formData, "token");
  const message = text(formData, "message");
  const result = await service().express(
    account.userId, token ? { token } : { publicationId: text(formData, "publicationId") }, message,
  );
  if (result.status !== "expressed") {
    const error = expressErrors[result.status];
    return result.status === "invalid_input"
      ? { version: previous.version + 1, values: { message }, errors: { message: error } }
      : { version: previous.version + 1, values: { message }, message: error };
  }
  revalidatePath("/developpeurs/echanges");
  redirect(`/developpeurs/echanges/${result.interestId}?envoye=1`);
}

export async function withdrawInterestAction(formData: FormData) {
  const interestId = text(formData, "interestId");
  const account = await signedIn(`/developpeurs/echanges/${interestId}`);
  const result = await service().withdraw(account.userId, interestId);
  if (result.status !== "withdrawn") redirect(`/developpeurs/echanges/${interestId}?erreur=retrait`);
  revalidatePath("/developpeurs/echanges");
  redirect("/developpeurs/echanges?retire=1");
}

export async function decideInterestAction(formData: FormData) {
  const interestId = text(formData, "interestId");
  const projectId = text(formData, "projectId");
  const path = `/projets/${projectId}/developpeurs/${interestId}`;
  const account = await signedIn(path);
  const decision = text(formData, "decision");
  if (decision !== "accept" && decision !== "decline" && decision !== "select") redirect(`${path}?erreur=decision`);
  const result = await service().decide(account.userId, interestId, decision);
  if (result.status === "not_found") redirect(`/projets/${projectId}/developpeurs`);
  revalidatePath(`/projets/${projectId}/developpeurs`);
  revalidatePath("/projets");
  redirect(result.status === "decided" ? `${path}?decision=${decision}` : `${path}?erreur=decision`);
}

export async function postMessageAction(previous: FormState, formData: FormData): Promise<FormState> {
  const interestId = text(formData, "interestId");
  const retour = internalReturnPath(text(formData, "retour"));
  const account = await signedIn(retour ?? "/");
  const message = text(formData, "message");
  const result = await service().post(account.userId, interestId, message);
  const version = previous.version + 1;
  if (result.status === "invalid_input") {
    return { version, values: { message }, errors: { message: "Écrivez un message de 1 à 2 000 caractères." } };
  }
  if (result.status === "thread_closed") return { version, values: { message }, message: "Cet échange est fermé." };
  if (result.status === "not_found") return { version, message: "Échange introuvable." };
  if (retour) revalidatePath(retour);
  return { version, statusMessage: "Message envoyé" };
}
