"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/account/form";
import { currentAccount } from "@/lib/auth/current";
import { internalReturnPath } from "@/lib/auth/return-to";
import { accountEmailBaseUrl, accountEmailTransport } from "@/lib/email/transport";
import { attachmentService } from "@/lib/attachments/attachment-service";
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
  incomplete: "Votre dossier professionnel doit être complet et vérifié avant de vous manifester. Consultez Mon compte → Dossier professionnel.",
  unavailable: "Les nouvelles mises en relation ne sont pas ouvertes pour le moment.",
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
  if (result.status === "developer_ineligible") redirect(`${path}?erreur=dossier`);
  redirect(result.status === "decided" ? `${path}?decision=${decision}` : `${path}?erreur=decision`);
}

export type SendMessageResult = { ok: true } | { ok: false; error: string; closed?: boolean };

export async function sendThreadMessageAction(input: {
  interestId: string;
  retour: string;
  text: string;
  attachmentIds: string[];
  projectDocumentIds: string[];
  clientKey: string;
}): Promise<SendMessageResult> {
  const retour = internalReturnPath(input.retour);
  const account = await signedIn(retour ?? "/");
  const result = await service().post(account.userId, input.interestId, {
    text: input.text, attachmentIds: input.attachmentIds, projectDocumentIds: input.projectDocumentIds, clientKey: input.clientKey,
  });
  if (result.status === "invalid_input") {
    return { ok: false, error: "Écrivez un message de 1 à 2 000 caractères ou joignez au moins un fichier (10 au plus)." };
  }
  if (result.status === "attachment_unavailable") {
    return { ok: false, error: "Un fichier joint n’est plus disponible. Retirez-le puis réessayez." };
  }
  if (result.status === "thread_closed") return { ok: false, error: "Cet échange est fermé.", closed: true };
  if (result.status === "developer_ineligible") return {
    ok: false, error: "Cet échange est en lecture seule tant que le dossier du développeur n’est pas éligible.", closed: true,
  };
  if (result.status === "not_found") return { ok: false, error: "Échange introuvable.", closed: true };
  if (retour) revalidatePath(retour);
  return { ok: true };
}

export async function deleteThreadAttachmentAction(formData: FormData) {
  const retour = internalReturnPath(text(formData, "retour")) ?? "/";
  const account = await signedIn(retour);
  await attachmentService(getPrisma()).remove({ kind: "user", userId: account.userId }, text(formData, "attachmentId"));
  revalidatePath(retour);
  redirect(retour);
}
