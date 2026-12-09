"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import type { FormState } from "@/components/account/form";
import { requireUser } from "@/lib/auth/current";
import { developerDossierService, isDeveloperReviewer } from "@/lib/auth/developer-dossier";
import { developerDossierPath, developerPolicy } from "@/lib/auth/developer-policy";
import { accountEmailBaseUrl, accountEmailTransport } from "@/lib/email/transport";
import { getPrisma } from "@/lib/prisma";

function text(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

function revision(form: FormData) {
  const value = text(form, "revision");
  return /^\d{1,10}$/.test(value) ? Number(value) : -1;
}

async function ownDossier() {
  const { userId } = await requireUser({ role: "developer", retour: developerDossierPath });
  const policy = developerPolicy();
  if (!policy) redirect(`${developerDossierPath}?erreur=indisponible`);
  return { userId, service: developerDossierService(getPrisma(), policy) };
}

export async function saveBusinessAction(previous: FormState, form: FormData): Promise<FormState> {
  const { service, userId } = await ownDossier();
  const values = {
    country: text(form, "country"),
    professionalStatus: text(form, "professionalStatus"),
    businessIdentifier: text(form, "businessIdentifier"),
    businessName: text(form, "businessName"),
    legalForm: text(form, "legalForm"),
    representsCompany: text(form, "representsCompany"),
    employmentCompatible: text(form, "employmentCompatible"),
    insurance: text(form, "insurance"),
  };
  const result = await service.saveBusiness(userId, {
    ...values, revision: revision(form), representsCompany: values.representsCompany === "on",
    employmentCompatible: values.employmentCompatible === "yes" ? true : values.employmentCompatible === "no" ? false
      : values.employmentCompatible || null,
    insurance: values.insurance || null,
  });
  const version = previous.version + 1;
  if (result.status === "invalid_input") return {
    version, values, message: "Vérifiez les informations d’activité.", errors: Object.fromEntries(
      Object.entries(result.fields).map(([field, messages]) => [field, messages?.[0] ?? "Vérifiez cette information."]),
    ),
  };
  if (result.status === "conflict") return { version, values, message: "Votre dossier a changé. Rechargez la page avant d’enregistrer à nouveau." };
  if (result.status !== "saved") return { version, values, message: "Les informations d’activité n’ont pas pu être modifiées." };
  revalidatePath(developerDossierPath);
  return { version, saved: true };
}

export async function saveCommitmentsAction(form: FormData) {
  const { service, userId } = await ownDossier();
  const result = await service.saveAcceptances(userId, form.getAll("acceptance").filter((value): value is string => typeof value === "string"), {
    terms: text(form, "termsVersion"), commitments: text(form, "commitmentsVersion"),
  });
  redirect(`${developerDossierPath}?${result.status === "saved" ? "ok=engagements" : `erreur=${result.status}`}`);
}

export async function requestDeveloperEmailAction() {
  const { service, userId } = await ownDossier();
  const transport = accountEmailTransport();
  const appUrl = transport && accountEmailBaseUrl();
  const result = await service.requestEmail(userId, transport && appUrl ? { transport, appUrl } : null);
  redirect(`${developerDossierPath}?${result.status === "sent" ? "ok=email" : `erreur=${result.status}`}`);
}

export async function confirmDeveloperEmailAction(form: FormData) {
  const { service, userId } = await ownDossier();
  const result = await service.confirmEmail(userId, text(form, "token"));
  redirect(`${developerDossierPath}?${result.status === "confirmed" ? "ok=confirme" : "erreur=invalid_token"}`);
}

export async function submitDossierAction(form: FormData) {
  const { service, userId } = await ownDossier();
  const result = await service.submit(userId, revision(form));
  redirect(`${developerDossierPath}?${result.status === "submitted" ? "ok=soumis" : `erreur=${result.status}`}`);
}

export async function reviewDossierAction(form: FormData) {
  const path = "/compte/revue-developpeurs";
  const { userId } = await requireUser({ retour: path });
  const policy = developerPolicy();
  if (!policy || !isDeveloperReviewer(userId)) notFound();
  const decision = text(form, "decision");
  const developerId = text(form, "developerId");
  if (decision !== "approved" && decision !== "needs_changes" && decision !== "restricted") notFound();
  if (text(form, "confirmDecision") !== "on") {
    redirect(`${path}?${new URLSearchParams({ dossier: developerId, resultat: "invalid_input" })}`);
  }
  const result = await developerDossierService(getPrisma(), policy).review(userId, developerId, revision(form), decision, {
    reason: text(form, "reason"), source: text(form, "source"), reference: text(form, "reference"),
  });
  if (result.status === "not_found") notFound();
  const query = new URLSearchParams({ dossier: developerId, resultat: result.status });
  redirect(`${path}?${query}`);
}
