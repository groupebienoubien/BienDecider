"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useAnnounce } from "@/components/site/live-region";
import { companionUnavailableMessage, companionWritingLabel } from "@/lib/conversation/web-presentation.mts";

const starters = [
  "J’ai un problème à régler",
  "J’ai une idée à explorer",
  "J’ai déjà un projet précis",
];

type FirstProject = { projectId: string; conversationId: string; projectVersion: number };
const projectLink = ({ projectId, conversationId }: FirstProject) => `/projets/${projectId}?conversation=${conversationId}`;

export function HomeExperience({ resume }: { resume?: ReactNode }) {
  const announce = useAnnounce();
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [project, setProject] = useState<FirstProject | null>(null);
  const [phase, setPhase] = useState<"creating" | "sending" | null>(null);
  const attempt = useRef<{ text: string; key: string } | null>(null);
  const loading = phase !== null;
  const ideaInput = useRef<HTMLTextAreaElement>(null);

  function fillStarter(starter: string) {
    const value = `${starter} : `;
    flushSync(() => setText(value));
    ideaInput.current?.focus();
    ideaInput.current?.setSelectionRange(value.length, value.length);
  }

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const firstMessage = text.trim();
    if (!firstMessage || loading) return;

    setError("");
    try {
      let current = project;
      if (!current) {
        setPhase("creating");
        announce("Préparation de votre projet…");
        const created = await fetch("/api/conversations", { method: "POST" });
        if (!created.ok) {
          setError(created.status === 503
            ? companionUnavailableMessage()
            : "Impossible de démarrer votre projet pour le moment.");
          return;
        }
        current = await created.json() as FirstProject;
        setProject(current);
      }

      setPhase("sending");
      announce(companionWritingLabel);
      const submission = attempt.current?.text === firstMessage
        ? attempt.current
        : { text: firstMessage, key: crypto.randomUUID() };
      attempt.current = submission;
      const sent = await fetch(`/api/conversations/${current.conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: submission.key,
          expectedProjectVersion: current.projectVersion,
          content: { kind: "text", text: firstMessage },
        }),
      });
      if (!sent.ok) {
        if (sent.status === 404 || sent.status === 410) {
          setProject(null);
          attempt.current = null;
          setError("Ce projet n’est plus accessible. Votre message est conservé ; vous pouvez démarrer un nouveau projet.");
          return;
        }
        setError(sent.status === 503
          ? companionUnavailableMessage()
          : "Votre projet est créé, mais le premier message n’a pas pu être envoyé. Vous pouvez réessayer.");
        return;
      }
      router.push(projectLink(current));
    } catch {
      setError("Une erreur est survenue pendant l’envoi. Votre message est conservé ; vérifiez votre connexion puis réessayez.");
    } finally {
      setPhase(null);
      announce("");
    }
  }

  return (
    <main className="overflow-hidden bg-paper" id="contenu" tabIndex={-1}>
      <section className="web-home web-hero">
        <div>
          <p className="web-eyebrow">
            POUR LES ENTREPRENEURS ET LES PETITES ENTREPRISES
          </p>
          <h1 className="web-hero-title">
            Décrivez votre idée.
            <br />
            <em className="text-forest">Repartez avec un projet clair.</em>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-ink-2">
            Racontez votre besoin avec vos mots. BienAIder pose les bonnes questions et construit la fiche de votre projet,
            que vous relirez avant toute décision de partage.
          </p>

          {resume}
          <form className="mt-6 rounded-lg border border-line-2 bg-surface p-4 shadow-2 focus-within:border-forest focus-within:ring-4 focus-within:ring-sage-100" onSubmit={start}>
            <label className="sr-only" htmlFor="project-idea">Décrivez votre idée ou votre problème</label>
            <textarea
              className="min-h-21 w-full resize-y bg-transparent px-1 py-2 text-[17px] leading-7 text-ink outline-none placeholder:text-ink-3"
              id="project-idea"
              maxLength={4000}
              onChange={(event) => setText(event.target.value)}
              placeholder="Par exemple : je passe mes soirées à préparer mes devis…"
              readOnly={loading}
              ref={ideaInput}
              required
              value={text}
            />
            <div className="flex flex-col justify-between gap-3 pt-2 sm:flex-row sm:items-center">
              <span className="text-sm text-ink-2">Quelques mots suffisent. Vous pourrez tout corriger.</span>
              <button
                className="min-h-11 rounded-full bg-forest px-5 py-2.5 font-semibold text-white transition-colors hover:bg-forest-700 disabled:cursor-wait disabled:opacity-70"
                disabled={loading || !text.trim()}
                type="submit"
              >
                {phase === "sending" ? companionWritingLabel
                  : phase === "creating" ? "Préparation…" : project ? "Renvoyer le message" : "Commencer →"}
              </button>
            </div>
          </form>

          <div className="mt-5">
            <p className="text-sm text-ink-2">Ou commencez par une amorce, modifiable avant l’envoi :</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {starters.map((starter) => (
                <button
                  className="min-h-11 rounded-full border border-line-2 bg-surface px-4 py-2 text-sm text-ink-2 hover:border-forest hover:text-forest"
                  disabled={loading}
                  key={starter}
                  onClick={() => fillStarter(starter)}
                  type="button"
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-xl border border-danger/30 bg-danger-100 p-4 text-sm text-danger" role="alert">
              {error} {project && <Link className="inline-flex min-h-11 items-center font-semibold underline" href={projectLink(project)}>Ouvrir mon projet</Link>}
            </p>
          )}

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-2">
            <li>✓ Sans inscription pour commencer</li>
            <li>✓ Conversation privée</li>
            <li>✓ Rien n’est publié sans votre accord</li>
          </ul>
        </div>

        <figure className="web-sample-wrap">
          <div aria-label="Exemple de fiche obtenue" className="web-sample">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber">EXEMPLE FICTIF</span>
              <span className="rounded-full bg-sage-100 px-3 py-1 text-xs font-semibold text-forest">Besoin clarifié</span>
            </div>
            <h2 className="mt-5 font-serif text-2xl text-ink">Préparer les devis plus vite</h2>
            <div className="mt-6 space-y-5">
              <section className="border-t border-line pt-4">
                <h3 className="font-semibold text-ink">Ce qui vous freine</h3>
                <p className="mt-2 text-sm leading-6 text-ink-2">
                  La préparation manuelle des devis prend du temps en fin de journée.
                </p>
              </section>
              <section className="border-t border-line pt-4">
                <h3 className="font-semibold text-ink">Pour commencer</h3>
                <p className="mt-2 text-sm leading-6 text-ink-2">
                  Rassembler les informations d’un chantier dans un modèle de devis réutilisable.
                </p>
              </section>
              <section className="border-t border-line pt-4">
                <h3 className="font-semibold text-ink">Comment saurez-vous que ça marche ?</h3>
                <p className="mt-2 text-sm leading-6 text-ink-2">
                  Passer moins de temps sur chaque devis, sans perdre les détails importants.
                </p>
              </section>
            </div>
          </div>
          <figcaption className="mt-4 text-sm leading-6 text-ink-3">
            Une fiche claire, construite pendant la conversation et relue avant tout partage.
          </figcaption>
        </figure>
      </section>

      <section className="web-home">
        <div className="web-steps">
          {[
            ["Vous racontez", "Une idée, un problème ou une intuition floue : écrivez comme vous parlez."],
            ["Nous clarifions ensemble", "Des questions utiles et votre fiche qui se construit au fil de l’échange."],
            ["Vous décidez de la suite", "Vous relisez votre projet. Rien n’est partagé sans votre accord."],
          ].map(([title, description]) => (
            <article key={title}>
              <h2 className="font-serif text-xl text-forest">{title}</h2>
              <p className="mt-2 leading-7 text-ink-2">{description}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
