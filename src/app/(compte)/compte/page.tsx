import type { Metadata } from "next";
import { AccountHeader } from "@/components/account/account-header";
import { ProfileForm } from "@/components/account/forms";
import { DocumentManager } from "@/components/attachments/documents";
import { requireUser } from "@/lib/auth/current";

export const metadata: Metadata = { title: "Mon compte · BienDecider" };

export default async function AccountPage() {
  const { user } = await requireUser({ retour: "/compte" });
  return (
    <>
      <AccountHeader active="profile" user={user} />
      <ProfileForm user={user} />
      {user.role === "developer" && (
        <div id="documents-profil">
          <DocumentManager
            intro="CV, références ou autres documents utiles. Ils ne sont pas publics : seuls vous et les entrepreneurs auprès desquels vous vous manifestez pouvez les télécharger, même avant leur réponse. Retirer un intérêt coupe l’accès de cet entrepreneur."
            scope={{ context: "profile" }}
            title="Documents du profil"
          />
        </div>
      )}
    </>
  );
}
