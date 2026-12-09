import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/account/forms";
import { currentAccount, homeFor } from "@/lib/auth/current";
import { internalReturnPath } from "@/lib/auth/return-to";

export const metadata: Metadata = { title: "Connexion · BienDecider" };

const reasons: Record<string, string> = {
  connexion_requise: "Connectez-vous pour accéder à cette page.",
  session_expiree: "Votre session a expiré. Reconnectez-vous.",
};

export default async function LoginPage({ searchParams }: PageProps<"/connexion">) {
  const { retour, motif } = await searchParams;
  const path = internalReturnPath(typeof retour === "string" ? retour : undefined) ?? undefined;
  const account = await currentAccount();
  if (account) redirect(path ?? homeFor(account.user.role));
  const reason = typeof motif === "string" ? reasons[motif] : undefined;
  const signup = path ? `/inscription?${new URLSearchParams({ retour: path })}` : "/inscription";
  return (
    <>
      <p className="web-eyebrow">Connexion</p>
      <h1 className="web-hero-title">Bon retour</h1>
      {reason && <p className="mt-4 rounded-md bg-forest-50 p-3" role="status">{reason}</p>}
      <LoginForm retour={path} />
      <p className="mt-6 text-center">
        Pas encore de compte ? <Link className="text-forest underline" href={signup}>Créer un compte</Link>
      </p>
    </>
  );
}
