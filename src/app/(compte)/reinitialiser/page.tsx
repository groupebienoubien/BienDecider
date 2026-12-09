import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/account/forms";

export const metadata: Metadata = { title: "Nouveau mot de passe · BienDecider", referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reinitialiser">) {
  const { jeton } = await searchParams;
  const token = typeof jeton === "string" && /^[\w-]{43}$/.test(jeton) ? jeton : null;
  return (
    <>
      <p className="web-eyebrow">Nouveau mot de passe</p>
      <h1 className="web-hero-title">Choisissez un nouveau mot de passe</h1>
      {token ? <ResetPasswordForm token={token} /> : (
        <p className="mt-6 rounded-lg border border-line-2 bg-surface p-5">
          Ce lien n’est pas valable.{" "}
          <Link className="text-forest underline" href="/mot-de-passe-oublie">Demander un nouveau lien</Link>
        </p>
      )}
    </>
  );
}
