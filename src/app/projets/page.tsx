import type { Metadata } from "next";
import Link from "next/link";
import { deleteProjectAction } from "@/app/(compte)/actions";
import { maturityLabels } from "@/components/site/project-resume";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { requireUser } from "@/lib/auth/current";
import { projectService } from "@/lib/conversation/project-service.mts";
import { getPrisma } from "@/lib/prisma";
import { getSiteVisitor, projectHref, type ProjectSummary } from "@/lib/site/visitor";
import { publicationService } from "@/lib/publication/publication-service";
import { matchingService } from "@/lib/matching/matching-service";

export const metadata: Metadata = { title: "Mes projets · BienDecider" };

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" });
const primary = "inline-flex min-h-11 items-center rounded-full bg-forest px-5 font-semibold text-white";

// D22: a draft is stored only with its first message, sent from the home page input.
function NewProject({ children }: { children: string }) {
  return <Link className={primary} href="/">{children}</Link>;
}

function ProjectCard({ project, publication, pending }: {
  project: ProjectSummary;
  publication?: { visibility: "link" | "public"; changedSincePublication: boolean };
  pending: number;
}) {
  const title = project.title ?? "Projet sans titre";
  return (
    <article className="rounded-lg border border-line-2 bg-surface p-5">
      <p className="flex flex-wrap gap-2">
        <span className="web-tag">{maturityLabels[project.maturity]}</span>
        <span className="web-tag">{publication ? `Publié · ${publication.visibility === "link" ? "lien privé" : "public"}` : "Brouillon privé"}</span>
        {publication?.changedSincePublication && <span className="web-tag">Modifié depuis la publication</span>}
      </p>
      <h2 className="mt-3 font-serif text-xl [overflow-wrap:anywhere]">{title}</h2>
      <p className="mt-1 text-sm text-ink-2">
        {project.hasExchange ? (
          <>Dernier échange le <time dateTime={project.lastActivityAt.toISOString()}>{dateFormat.format(project.lastActivityAt)}</time></>
        ) : "Aucun échange pour le moment"}
      </p>
      {(publication || pending > 0) && (
        <Link className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold text-forest underline" href={`/projets/${project.projectId}/developpeurs`}>
          Développeurs intéressés<span className="sr-only"> pour « {title} »</span>
          {pending > 0 && (
            <span className="web-tag ok no-underline">{pending} en attente</span>
          )}
        </Link>
      )}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <details className="group">
          <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-full px-3 text-danger">
            Supprimer<span className="sr-only"> « {title} »</span>
          </summary>
          <form action={deleteProjectAction} className="mt-2 grid gap-2 rounded-md bg-danger-100 p-3">
            <input name="projectId" type="hidden" value={project.projectId} />
            <p className="text-sm">La conversation et la fiche seront effacées définitivement.</p>
            <button className="min-h-11 rounded-full bg-danger px-5 font-semibold text-white" type="submit">
              Confirmer la suppression
            </button>
          </form>
        </details>
        <Link className={primary} href={projectHref(project)}>
          Ouvrir<span className="sr-only"> « {title} »</span>&nbsp;→
        </Link>
      </div>
    </article>
  );
}

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ supprime?: string }> }) {
  const account = await requireUser({ role: "entrepreneur", retour: "/projets" });
  // Sequential: the local `prisma dev` server mixes up concurrent queries.
  const visitor = await getSiteVisitor();
  const projects = await projectService(getPrisma()).listOwned(account.userId);
  const publications = new Map((await publicationService(getPrisma()).listOwnedPublications(account.userId))
    .map((publication) => [publication.projectId, publication]));
  const pending = await matchingService(getPrisma()).pendingCounts(account.userId);
  const { supprime } = await searchParams;
  return (
    <>
      <SiteHeader visitor={visitor} />
      <main className="web-home max-w-3xl py-10 sm:py-16" id="contenu" tabIndex={-1}>
        <p className="web-eyebrow">Mon espace</p>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="web-hero-title">Mes projets</h1>
          {projects.length > 0 && <NewProject>Nouveau projet</NewProject>}
        </div>
        {supprime && <p className="web-tag ok mt-6" role="status">Projet supprimé.</p>}
        <div className="mt-8 grid gap-4">
          {projects.length ? projects.map((project) => <ProjectCard key={project.projectId} pending={pending.get(project.projectId) ?? 0} project={project} publication={publications.get(project.projectId)} />) : (
            <section className="rounded-lg border border-line-2 bg-surface p-6">
              <h2 className="font-serif text-xl">Aucun projet pour l’instant</h2>
              <p className="mt-2 mb-4 text-ink-2">
                Décrivez une idée ou un problème : la fiche se construit pendant la conversation.
              </p>
              <NewProject>Commencer un projet</NewProject>
            </section>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
