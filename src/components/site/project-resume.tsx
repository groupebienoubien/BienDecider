import Link from "next/link";
import { projectHref, type ProjectSummary } from "@/lib/site/visitor";

export const maturityLabels = {
  exploration: "Exploration",
  need_clarified: "Besoin clarifié",
  ready_to_share: "Prêt à relire",
};

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" });

export function ProjectResume({ project }: { project: ProjectSummary }) {
  return (
    <section className="mt-6 rounded-lg border border-line-2 bg-surface p-4" aria-labelledby="resume-title">
      <p className="text-sm font-semibold text-forest">Votre projet en cours</p>
      <h2 className="mt-1 font-serif text-xl [overflow-wrap:anywhere]" id="resume-title">{project.title ?? "Projet sans titre"}</h2>
      <p className="mt-1 text-sm text-ink-2">
        {maturityLabels[project.maturity]} · {project.hasExchange ? (
          <>Dernier échange le <time dateTime={project.lastActivityAt.toISOString()}>{dateFormat.format(project.lastActivityAt)}</time></>
        ) : "Aucun échange pour le moment"}
      </p>
      <Link className="web-nav-link mt-2 border border-line-2" href={projectHref(project)}>Reprendre</Link>
    </section>
  );
}
