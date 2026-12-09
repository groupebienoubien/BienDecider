import type { Metadata } from "next";
import Link from "next/link";
import { switchAccountAction } from "@/app/(compte)/actions";
import { requireUser } from "@/lib/auth/current";

export const metadata: Metadata = { title: "Page non disponible · BienDecider" };

const roles = { entrepreneur: "entrepreneur", developer: "développeur" } as const;

export default async function UnavailablePage() {
  const { user } = await requireUser({ retour: "/non-disponible" });
  return (
    <>
      <p className="web-eyebrow">Accès</p>
      <h1 className="web-hero-title">Cette page n’est pas disponible avec ce compte</h1>
      <p className="mt-4 text-ink-2">Vous êtes connecté en tant que {roles[user.role]}.</p>
      <form action={switchAccountAction} className="mt-6 flex flex-wrap gap-3">
        <Link className="inline-flex min-h-11 items-center rounded-full bg-forest px-5 font-semibold text-white" href="/compte">
          Mon compte
        </Link>
        <button className="min-h-11 rounded-full border border-line-2 bg-surface px-5 font-semibold text-forest">
          Changer de compte
        </button>
      </form>
    </>
  );
}
