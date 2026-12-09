import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { confirmDeveloperEmailAction } from "../actions";
import { Submit } from "@/components/account/form";
import { requireUser } from "@/lib/auth/current";
import { developerDossierPath, developerPolicy } from "@/lib/auth/developer-policy";

export const metadata: Metadata = {
  title: "Confirmer mon adresse · BienDecider",
  referrer: "no-referrer",
  robots: { index: false, follow: false, noarchive: true },
};

export default async function ConfirmDeveloperEmailPage({ searchParams }: PageProps<"/compte/dossier-developpeur/email">) {
  if (!developerPolicy()) notFound();
  const { jeton } = await searchParams;
  if (typeof jeton !== "string" || !/^[\w-]{43}$/.test(jeton)) notFound();
  const { user } = await requireUser({ role: "developer", retour: `${developerDossierPath}/email?jeton=${jeton}` });
  return (
    <>
      <h1 className="web-hero-title">Confirmer mon adresse e-mail</h1>
      <p className="mt-4">Confirmer l’adresse <strong className="break-all">{user.email}</strong> du compte actuellement connecté.</p>
      <form action={confirmDeveloperEmailAction} className="mt-4">
        <input name="token" type="hidden" value={jeton} />
        <Submit>Confirmer mon adresse</Submit>
      </form>
      <Link className="mt-4 inline-flex min-h-11 items-center text-forest underline" href={developerDossierPath}>Retour à mon dossier</Link>
    </>
  );
}
