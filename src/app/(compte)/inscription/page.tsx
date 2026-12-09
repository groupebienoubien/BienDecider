import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/account/forms";
import { currentAccount, homeFor } from "@/lib/auth/current";
import { internalReturnPath } from "@/lib/auth/return-to";

export const metadata: Metadata = { title: "Créer un compte · BienDecider" };

export default async function RegisterPage({ searchParams }: PageProps<"/inscription">) {
  const { retour, role } = await searchParams;
  const path = internalReturnPath(typeof retour === "string" ? retour : undefined) ?? undefined;
  const account = await currentAccount();
  if (account) redirect(path ?? homeFor(account.user.role));
  const login = path ? `/connexion?${new URLSearchParams({ retour: path })}` : "/connexion";
  return (
    <>
      <p className="web-eyebrow">Créer un compte</p>
      <h1 className="web-hero-title">Votre espace BienDecider</h1>
      <RegisterForm initialRole={role === "developpeur" ? "developer" : "entrepreneur"} retour={path} />
      <p className="mt-6 text-center">
        Déjà inscrit ? <Link className="text-forest underline" href={login}>Se connecter</Link>
      </p>
    </>
  );
}
