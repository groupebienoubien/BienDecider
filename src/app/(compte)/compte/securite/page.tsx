import type { Metadata } from "next";
import { logoutAction } from "@/app/(compte)/actions";
import { AccountHeader } from "@/components/account/account-header";
import { DeleteAccountForm, PasswordForm } from "@/components/account/forms";
import { requireUser } from "@/lib/auth/current";

export const metadata: Metadata = { title: "Sécurité · Mon compte · BienDecider" };

export default async function AccountSecurityPage() {
  const { user } = await requireUser({ retour: "/compte/securite" });
  return (
    <>
      <AccountHeader active="security" user={user} />
      <PasswordForm />
      <section className="mt-6 rounded-lg border border-line-2 bg-surface p-5 sm:p-8">
        <h2 className="font-serif text-xl font-semibold text-forest">Session</h2>
        <form action={logoutAction} className="mt-4">
          <button className="min-h-11 rounded-full border border-line-2 bg-surface px-5 font-semibold text-forest">
            Se déconnecter
          </button>
        </form>
      </section>
      <div className="mt-8 border-t border-line-2">
        <DeleteAccountForm role={user.role} />
      </div>
    </>
  );
}
