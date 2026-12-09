import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/account/forms";

export const metadata: Metadata = { title: "Mot de passe oublié · BienDecider" };

export default function ForgotPasswordPage() {
  return (
    <>
      <Link className="inline-flex min-h-11 items-center text-forest underline" href="/connexion">← Connexion</Link>
      <p className="web-eyebrow mt-4">Mot de passe oublié</p>
      <h1 className="web-hero-title">Réinitialiser votre mot de passe</h1>
      <ForgotPasswordForm />
    </>
  );
}
