"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/account/form";
import { deviceFrom } from "@/lib/admin/access";
import { accountService } from "@/lib/auth/account-service";
import { channelLinkService } from "@/lib/auth/channel-link";
import { accountSecret, currentAccount, homeFor } from "@/lib/auth/current";
import { internalReturnPath } from "@/lib/auth/return-to";
import { accountSessionCookie, revokeSession, sessionCookieOptions } from "@/lib/auth/session";
import { guestCookieName, guestSecret } from "@/lib/conversation/guest-session.mts";
import { projectService } from "@/lib/conversation/project-service.mts";
import { accountEmailBaseUrl, accountEmailTransport } from "@/lib/email/transport";
import { getPrisma } from "@/lib/prisma";

type Errors = Record<string, string[] | undefined>;
const duplicateEmail = "Un compte existe déjà avec cette adresse. Connectez-vous plutôt.";

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function firstErrors(fields: Errors, rename: Record<string, string> = {}) {
  return Object.fromEntries(Object.entries(fields).flatMap(([key, messages]) =>
    messages?.[0] ? [[rename[key] ?? key, messages[0]]] : []));
}

function answer(previous: FormState, values: Record<string, string>, rest: Omit<FormState, "version" | "values">) {
  return { version: previous.version + 1, values, ...rest };
}

function skillsOf(value: string) {
  return value.split(",").map((skill) => skill.trim()).filter(Boolean);
}

async function openSession(session: { secret: string; expiresAt: Date }, role: string) {
  const store = await cookies();
  const previous = accountSecret(store);
  if (previous) await revokeSession(getPrisma(), previous, new Date());
  store.set(accountSessionCookie, session.secret, sessionCookieOptions(session.expiresAt));
  // An entrepreneur's guest projects now belong to the account (attached in the same transaction).
  if (role === "entrepreneur") store.delete(guestCookieName);
}

async function signInOptions() {
  return { guestSecret: guestSecret(await cookies()), device: deviceFrom((await headers()).get("user-agent")) };
}

export async function loginAction(previous: FormState, formData: FormData): Promise<FormState> {
  const values = { email: text(formData, "email") };
  const password = text(formData, "password");
  if (!password) return answer(previous, values, { errors: { password: "Saisissez votre mot de passe." } });
  const result = await accountService(getPrisma()).login({ email: values.email, password }, await signInOptions());
  if (result.status === "invalid_input") return answer(previous, values, { errors: firstErrors(result.fields) });
  if (result.status === "blocked") {
    const minutes = Math.max(1, Math.ceil((result.until.getTime() - Date.now()) / 60_000));
    return answer(previous, values, {
      message: `Trop de tentatives de connexion. Réessayez dans ${minutes} minute${minutes > 1 ? "s" : ""}.`,
    });
  }
  if (result.status === "invalid_credentials") {
    return answer(previous, values, { message: "Adresse e-mail ou mot de passe incorrect." });
  }
  await openSession(result.session, result.user.role);
  redirect(internalReturnPath(text(formData, "retour")) ?? homeFor(result.user.role));
}

export async function registerAction(previous: FormState, formData: FormData): Promise<FormState> {
  const role = text(formData, "role");
  const values = {
    role, name: text(formData, "name"), email: text(formData, "email"),
    headline: text(formData, "headline"), skills: text(formData, "skills"),
    terms: formData.get("terms") === "on" ? "on" : "",
  };
  const result = await accountService(getPrisma()).register({
    role, name: values.name, email: values.email, password: text(formData, "password"),
    termsAccepted: values.terms === "on",
    ...(role === "developer" ? { headline: values.headline, skills: skillsOf(values.skills) } : {}),
  }, await signInOptions());
  if (result.status === "invalid_input") {
    const errors = firstErrors(result.fields, { termsAccepted: "terms" });
    if (errors.role) errors.role = "Choisissez un rôle.";
    return answer(previous, values, { errors });
  }
  if (result.status === "duplicate_email") return answer(previous, values, { errors: { email: duplicateEmail } });
  await openSession(result.session, result.user.role);
  redirect(internalReturnPath(text(formData, "retour")) ?? homeFor(result.user.role));
}

export async function forgotPasswordAction(previous: FormState, formData: FormData): Promise<FormState> {
  const values = { email: text(formData, "email") };
  const transport = accountEmailTransport();
  const appUrl = transport && accountEmailBaseUrl();
  const delivery = transport && appUrl ? { transport, appUrl } : null;
  const result = await accountService(getPrisma()).requestReset(values.email, delivery);
  if (result.status === "invalid_email") {
    return answer(previous, values, { errors: { email: "Saisissez une adresse e-mail valide." } });
  }
  if (result.status === "unavailable") {
    return answer(previous, values, {
      message: "L’envoi d’e-mails est momentanément indisponible. Réessayez plus tard.",
    });
  }
  return answer(previous, values, { saved: true });
}

export async function resetPasswordAction(previous: FormState, formData: FormData): Promise<FormState> {
  const result = await accountService(getPrisma()).resetPassword(text(formData, "token"), text(formData, "password"));
  if (result.status === "invalid_password") {
    return answer(previous, {}, {
      errors: { password: "Le mot de passe doit comporter entre 8 et 200 caractères." },
    });
  }
  if (result.status === "invalid_token") {
    return answer(previous, {}, { message: "Ce lien n’est plus valable. Demandez-en un nouveau." });
  }
  // A reset is not a sign-in from this browser's guest session: nothing is attached.
  await openSession(result.session, "");
  redirect(homeFor(result.user.role));
}

async function signedIn() {
  const account = await currentAccount();
  if (!account) redirect("/connexion?motif=session_expiree&retour=%2Fcompte");
  return account;
}

export async function generateWhatsAppLinkCodeAction(previous: FormState, formData: FormData): Promise<FormState> {
  const account = await signedIn();
  if (formData.get("intent") === "cancel") {
    await channelLinkService(getPrisma()).cancelCode(account.userId);
    return answer(previous, {}, { saved: true });
  }
  if (process.env.WHATSAPP_SIMULATOR_ENABLED !== "1" || process.env.VERCEL_ENV === "production") {
    return answer(previous, {}, { message: "La liaison WhatsApp simulée est indisponible dans cet environnement." });
  }
  const result = await channelLinkService(getPrisma()).issueCode(
    account.userId, formData.get("consent") === "on",
  );
  if (result.status === "consent_required") {
    return answer(previous, {}, { errors: { consent: "Confirmez votre accord pour associer ce numéro." } });
  }
  if (result.status === "unavailable") {
    return answer(previous, {}, { message: "La liaison WhatsApp simulée est indisponible dans cet environnement." });
  }
  if (result.status === "not_found") {
    return answer(previous, {}, { message: "Votre compte n’est plus disponible. Rechargez la page." });
  }
  return answer(previous, { consent: "on", code: result.code }, { saved: true });
}

export async function revokeWhatsAppLinkAction(previous: FormState, formData: FormData): Promise<FormState> {
  const account = await signedIn();
  const identityId = text(formData, "identityId");
  if (!identityId || identityId.length > 64) {
    return answer(previous, {}, { message: "Ce rattachement n’est plus disponible." });
  }
  const result = await channelLinkService(getPrisma()).revoke(account.userId, identityId);
  if (result.status === "not_found") {
    return answer(previous, {}, { message: "Ce rattachement n’est plus actif." });
  }
  revalidatePath("/compte/notifications");
  return answer(previous, {}, { saved: true });
}

export async function updateProfileAction(previous: FormState, formData: FormData): Promise<FormState> {
  const account = await signedIn();
  const values = {
    name: text(formData, "name"), email: text(formData, "email"),
    headline: text(formData, "headline"), skills: text(formData, "skills"),
    location: text(formData, "location"), experience: text(formData, "experience"),
    availability: text(formData, "availability"), approach: text(formData, "approach"),
  };
  const developer = account.user.role === "developer";
  const result = await accountService(getPrisma()).updateProfile(account.userId, {
    name: values.name, email: values.email,
    ...(developer ? {
      headline: values.headline, skills: skillsOf(values.skills), location: values.location,
      experience: values.experience, availability: values.availability, approach: values.approach,
    } : {}),
  }, text(formData, "currentPassword"));
  if (result.status === "invalid_input") return answer(previous, values, { errors: firstErrors(result.fields) });
  if (result.status === "invalid_credentials") {
    return answer(previous, values, {
      errors: { currentPassword: "Saisissez votre mot de passe actuel pour changer d’adresse e-mail." },
    });
  }
  if (result.status === "duplicate_email") return answer(previous, values, { errors: { email: duplicateEmail } });
  if (result.status !== "updated") return answer(previous, values, { message: "Enregistrement impossible. Rechargez la page." });
  revalidatePath("/compte");
  return answer(previous, values, { saved: true });
}

export async function notificationsAction(previous: FormState, formData: FormData): Promise<FormState> {
  const account = await signedIn();
  const notify = formData.get("notify") === "on";
  await accountService(getPrisma()).updateNotifications(account.userId, notify);
  revalidatePath("/compte/notifications");
  return answer(previous, { notify: notify ? "on" : "" }, { saved: true });
}

export async function changePasswordAction(previous: FormState, formData: FormData): Promise<FormState> {
  const account = await signedIn();
  const result = await accountService(getPrisma()).changePassword(
    account.userId, account.id, text(formData, "currentPassword"), text(formData, "password"),
  );
  if (result.status === "invalid_password") {
    return answer(previous, {}, { errors: { password: "Le mot de passe doit comporter entre 8 et 200 caractères." } });
  }
  if (result.status === "invalid_credentials") {
    return answer(previous, {}, { errors: { currentPassword: "Mot de passe actuel incorrect." } });
  }
  return answer(previous, {}, { saved: true });
}

async function closeSession() {
  const store = await cookies();
  const secret = accountSecret(store);
  if (secret) await revokeSession(getPrisma(), secret, new Date());
  store.delete(accountSessionCookie);
}

export async function logoutAction() {
  await closeSession();
  redirect("/");
}

export async function switchAccountAction() {
  await closeSession();
  redirect("/connexion");
}

export async function deleteAccountAction(previous: FormState, formData: FormData): Promise<FormState> {
  const account = await signedIn();
  const result = await accountService(getPrisma()).deleteAccount(account.userId, text(formData, "currentPassword"));
  if (result.status === "invalid_credentials") {
    return answer(previous, {}, { errors: { currentPassword: "Mot de passe incorrect." } });
  }
  (await cookies()).delete(accountSessionCookie);
  redirect("/?compte=supprime");
}

export async function deleteProjectAction(formData: FormData) {
  const account = await currentAccount();
  if (!account) redirect("/connexion?motif=session_expiree&retour=%2Fprojets");
  if (account.user.role !== "entrepreneur") redirect("/non-disponible");
  await projectService(getPrisma()).deleteOwned(account.userId, text(formData, "projectId"));
  revalidatePath("/projets");
  redirect("/projets?supprime=1");
}
