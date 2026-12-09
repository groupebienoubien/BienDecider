"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/account/form";
import { currentAccount } from "@/lib/auth/current";
import { getPrisma } from "@/lib/prisma";
import { publicationService } from "@/lib/publication/publication-service";

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function answer(previous: FormState, rest: Omit<FormState, "version">): FormState {
  return { version: previous.version + 1, ...rest };
}

function blockedMessage(missing: string[], leaks: { fieldKey: string }[]) {
  if (leaks.length) return "Retirez les coordonnées détectées dans la fiche avant de la publier.";
  if (missing.length) return `La fiche doit encore être complétée : ${missing.join(", ")}.`;
  return "La publication n’a pas pu être vérifiée. Rechargez la page puis réessayez.";
}

export async function publicationAction(previous: FormState, formData: FormData): Promise<FormState> {
  const projectId = text(formData, "projectId");
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) {
    return answer(previous, { message: "Ce projet n’est plus disponible." });
  }
  const account = await currentAccount();
  if (!account || account.user.role !== "entrepreneur") {
    return answer(previous, { message: "Connectez-vous avec un compte entrepreneur pour gérer la publication." });
  }

  const service = publicationService(getPrisma());
  const actor = { kind: "user", userId: account.userId } as const;
  const intent = text(formData, "intent");
  const visibility = text(formData, "visibility");
  const consentAccepted = formData.get("consent") === "on";
  const projectVersion = Number(text(formData, "projectVersion"));
  if (["publish", "visibility", "republish"].includes(intent) &&
      (!text(formData, "projectVersion") || !Number.isSafeInteger(projectVersion) || projectVersion < 0)) {
    return answer(previous, { message: "La version de cet aperçu est invalide. Rechargez la page." });
  }

  if (intent === "publish") {
    if (visibility === "private") {
      return answer(previous, { saved: true, statusMessage: "Votre fiche reste privée. Rien n’a été publié." });
    }
    if (visibility !== "link" && visibility !== "public") {
      return answer(previous, { message: "Choisissez qui peut lire la fiche." });
    }
    if (!consentAccepted) {
      return answer(previous, { errors: { consent: "Cochez votre accord pour publier cette fiche." } });
    }
    const result = await service.publish(actor, projectId, visibility, consentAccepted, projectVersion);
    if (result.status === "version_conflict") return answer(previous, { message: "Votre fiche a changé. Rechargez et relisez l’aperçu avant de publier." });
    if (result.status === "blocked") return answer(previous, { message: blockedMessage(result.missing, result.leaks) });
    if (result.status !== "published") {
      return answer(previous, { message: result.status === "already_published"
        ? "Cette fiche est déjà publiée. Utilisez les commandes de publication existantes."
        : "Cette fiche n’est plus accessible depuis votre compte." });
    }
    revalidatePath(`/projets/${projectId}/partager`);
    revalidatePath("/projets");
    return answer(previous, {
      saved: true,
      statusMessage: result.visibility === "link" ? "La fiche est publiée par lien privé." : "La fiche est publiée dans l’espace développeurs.",
    });
  }

  if (intent === "visibility") {
    if (visibility === "private") {
      const result = await service.withdraw(actor, projectId);
      if (result.status !== "withdrawn" && result.status !== "not_published") {
        return answer(previous, { message: "Impossible de retirer cette publication. Rechargez la page." });
      }
      revalidatePath(`/projets/${projectId}/partager`);
      revalidatePath("/projets");
      return answer(previous, { saved: true, statusMessage: "La fiche est maintenant privée." });
    }
    if (visibility !== "link" && visibility !== "public") {
      return answer(previous, { message: "Choisissez qui peut lire la fiche." });
    }
    if (!consentAccepted) {
      return answer(previous, { errors: { consent: "Cochez votre accord pour changer la visibilité." } });
    }
    const result = await service.changeVisibility(actor, projectId, visibility, consentAccepted, projectVersion);
    if (result.status === "version_conflict") return answer(previous, { message: "Votre fiche a changé. Rechargez et relisez l’aperçu." });
    if (result.status === "blocked") return answer(previous, { message: blockedMessage(result.missing, result.leaks) });
    if (result.status !== "visibility_changed" && result.status !== "unchanged") {
      return answer(previous, { message: "Impossible de changer la visibilité. Rechargez la page." });
    }
    revalidatePath(`/projets/${projectId}/partager`);
    revalidatePath("/projets");
    return answer(previous, { saved: true, statusMessage: "La visibilité de la fiche a été mise à jour." });
  }

  if (intent === "republish") {
    if (!consentAccepted) {
      return answer(previous, { errors: { consent: "Cochez votre accord pour republier cette version." } });
    }
    const result = await service.republish(actor, projectId, consentAccepted, projectVersion);
    if (result.status === "version_conflict") return answer(previous, { message: "Votre fiche a changé. Rechargez et relisez l’aperçu avant de republier." });
    if (result.status === "blocked") return answer(previous, { message: blockedMessage(result.missing, result.leaks) });
    if (result.status !== "republished" && result.status !== "unchanged") {
      return answer(previous, { message: "Impossible de republier cette fiche. Rechargez la page." });
    }
    revalidatePath(`/projets/${projectId}/partager`);
    revalidatePath("/projets");
    return answer(previous, { saved: true, statusMessage: "La nouvelle version a été publiée." });
  }

  if (intent === "regenerate-link") {
    const result = await service.regenerateLink(actor, projectId);
    if (result.status !== "link_regenerated") {
      return answer(previous, { message: "Impossible de régénérer ce lien. Vérifiez que la fiche est publiée par lien privé." });
    }
    revalidatePath(`/projets/${projectId}/partager`);
    return answer(previous, { saved: true, statusMessage: "L’ancien lien est invalidé. Un nouveau lien est prêt." });
  }

  if (intent === "withdraw") {
    const result = await service.withdraw(actor, projectId);
    if (result.status !== "withdrawn") {
      return answer(previous, { message: "Impossible de retirer cette publication. Rechargez la page." });
    }
    revalidatePath(`/projets/${projectId}/partager`);
    revalidatePath("/projets");
    return answer(previous, { saved: true, statusMessage: "La fiche est maintenant privée." });
  }

  return answer(previous, { message: "Cette action n’est pas disponible." });
}
