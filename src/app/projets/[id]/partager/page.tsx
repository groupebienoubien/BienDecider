import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LoginForm, RegisterForm } from "@/components/account/forms";
import { BriefView } from "@/components/publication/brief-view";
import { ShareControls } from "@/components/publication/share-controls";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { universalLabels } from "@/lib/conversation/web-presentation.mts";
import { getPrisma } from "@/lib/prisma";
import { currentPublicationActor } from "@/lib/publication/actor";
import { publicationService } from "@/lib/publication/publication-service";
import { getSiteVisitor } from "@/lib/site/visitor";

export const metadata: Metadata = { title: "Partager ma fiche · BienDecider", robots: { index: false, follow: false } };

export default async function SharePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const visitor = await getSiteVisitor();
  if (visitor.kind === "developer") redirect("/non-disponible");
  const actor = await currentPublicationActor();
  if (!actor) notFound();
  const result = await publicationService(getPrisma()).read(actor, id);
  if (result.status !== "found") notFound();
  const project = result.project;
  const retour = `/projets/${id}/partager`;
  const workspace = `/projets/${id}?conversation=${project.conversationId ?? ""}`;
  const enabled = project.maturity === "ready_to_share" && !project.missing.length && !project.leaks.length;
  return (
    <>
      <SiteHeader visitor={visitor} />
      <main className="web-home py-10 sm:py-14" id="contenu" tabIndex={-1}>
        <Link className="inline-flex min-h-11 items-center text-forest underline" href={workspace}>← Retour à mon projet</Link>
        <p className="web-eyebrow mt-4">Partager mon projet</p>
        <h1 className="web-hero-title">
          {project.brief ? "Voici ce que lira le développeur" : "Votre projet n’est pas encore prêt à être partagé"}
        </h1>
        <p className="mt-4 max-w-2xl text-ink-2">
          Rien n’est envoyé sans votre accord. Relisez les formulations de votre fiche avant de choisir qui peut la lire.
        </p>
        {!project.brief && (
          <section aria-label="Avant de partager" className="mt-6 rounded-lg border border-line-2 bg-surface p-5">
            <h2 className="font-serif text-xl">Encore à compléter</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {project.missing.map((item) => <li key={item}>{item}</li>)}
              {!project.missing.length && <li>Terminer la relecture et valider le récapitulatif dans la conversation.</li>}
            </ul>
            <Link className="mt-4 inline-flex min-h-11 items-center font-semibold text-forest underline" href={workspace}>Reprendre ma fiche</Link>
          </section>
        )}
        {project.leaks.length > 0 && (
          <section aria-label="Coordonnées détectées" className="mt-6 rounded-lg border border-danger bg-danger-100 p-5" role="alert">
            <h2 className="font-semibold text-danger">Retirez les coordonnées avant de publier</h2>
            <p className="mt-2">Cette détection de formats courants n’est pas une anonymisation automatique.</p>
            <ul className="mt-3 grid gap-3">
              {project.leaks.map((leak, index) => {
                const label = leak.fieldKey === "title" && (!leak.blockId || leak.blockTitle) ? (leak.blockTitle ? "Titre du bloc" : "Titre du projet")
                  : universalLabels[leak.fieldKey as keyof typeof universalLabels] ?? leak.fieldKey;
                const edit = new URLSearchParams({ conversation: project.conversationId ?? "", corriger: leak.fieldKey });
                if (leak.blockId) edit.set("bloc", leak.blockId);
                if (leak.blockTitle) edit.set("titreBloc", "1");
                return (
                  <li className="break-words" key={index}>
                    <b>{label} · {leak.kind}</b> : « {leak.excerpt} »{" "}
                    {leak.inLabel && <span>Le nom de la rubrique contient une coordonnée : retirez cette rubrique, puis recréez-la avec un nom neutre. </span>}
                    <Link className="inline-flex min-h-11 items-center font-semibold text-forest underline"
                      href={`/projets/${id}?${edit}`}>Corriger {label.toLocaleLowerCase("fr-FR")}</Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            {project.publication?.status === "published" && project.publication.changedSincePublication && project.publication.publishedBrief && (
              <details className="mb-6 rounded-lg border border-line-2 p-4">
                <summary className="min-h-11 cursor-pointer py-3 font-semibold text-forest">Voir la version actuellement lue par les développeurs</summary>
                <BriefView brief={project.publication.publishedBrief} />
              </details>
            )}
            {project.publication?.status === "published" && project.publication.changedSincePublication && project.brief && (
              <h2 className="mb-4 font-serif text-xl">Brouillon de la prochaine version</h2>
            )}
            {project.brief && <BriefView brief={project.brief} />}
          </div>
          <aside aria-label="Conditions du partage" className="min-w-0">
            <section className="rounded-lg border border-line-2 bg-surface p-5">
              <h2 className="font-serif text-xl text-forest">Ce qui est partagé</h2>
              <p className="mt-2">Le titre, le secteur et les rubriques de cette fiche, avec leurs points à préciser.</p>
              <h2 className="mt-5 font-serif text-xl text-forest">Ce qui reste privé</h2>
              <p className="mt-2">La conversation, votre nom, votre e-mail et vos informations de compte.</p>
              <p className="mt-4 text-sm text-ink-2">Un lien privé peut être retransmis par son destinataire. Vous pouvez le régénérer ou retirer la publication à tout moment.</p>
            </section>
            {actor.kind === "guest" ? (
              <section aria-label="Un compte pour publier" className="mt-6">
                <h2 className="font-serif text-xl">Un compte pour garder la main</h2>
                <p className="mt-2">Votre projet sera rattaché à votre compte. Le consentement de publication restera à cocher après la connexion.</p>
                <RegisterForm entrepreneurOnly initialRole="entrepreneur" retour={retour} />
                <details className="mt-4">
                  <summary className="min-h-11 cursor-pointer py-3 font-semibold text-forest">J’ai déjà un compte</summary>
                  <LoginForm retour={retour} />
                </details>
              </section>
            ) : (
              <ShareControls enabled={enabled} projectId={id} projectVersion={project.projectVersion} publication={project.publication} />
            )}
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
