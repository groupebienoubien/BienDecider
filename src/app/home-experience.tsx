"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

const starters = [
  "J’ai un problème à régler",
  "J’ai une idée à explorer",
  "J’ai déjà un projet précis",
];

export function HomeExperience() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [workspace, setWorkspace] = useState("");
  const [loading, setLoading] = useState(false);

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const firstMessage = text.trim();
    if (!firstMessage || loading) return;

    setLoading(true);
    setError("");
    setWorkspace("");
    try {
      const created = await fetch("/api/conversations", { method: "POST" });
      if (!created.ok) throw new Error("Impossible de démarrer votre projet pour le moment.");
      const project = await created.json() as { projectId: string; conversationId: string; projectVersion: number };
      const destination = `/projets/${project.projectId}?conversation=${project.conversationId}`;
      setWorkspace(destination);

      const sent = await fetch(`/api/conversations/${project.conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: crypto.randomUUID(),
          expectedProjectVersion: project.projectVersion,
          content: { kind: "text", text: firstMessage },
        }),
      });
      if (!sent.ok) throw new Error("Votre projet est créé, mais le premier message n’a pas pu être envoyé.");
      router.push(destination);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Une erreur inattendue est survenue.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen overflow-hidden bg-paper">
      <header className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
        <Link aria-label="BienAIder, accueil" className="font-serif text-2xl font-semibold text-forest" href="/">
          Bien<em>AI</em>der
        </Link>
        <span className="rounded-full border border-line bg-surface px-3 py-1 text-xs text-ink-2">
          Sans inscription pour commencer
        </span>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 pb-16 pt-12 lg:grid-cols-[1.05fr_.95fr] lg:gap-16 lg:pb-24 lg:pt-20">
        <div>
          <p className="mb-4 text-sm font-semibold tracking-wide text-forest">
            POUR LES ENTREPRENEURS ET LES PETITES ENTREPRISES
          </p>
          <h1 className="max-w-3xl font-serif text-5xl leading-[1.08] tracking-tight text-ink sm:text-6xl">
            Décrivez votre idée.
            <br />
            <em className="text-forest">Repartez avec un projet clair.</em>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-ink-2">
            Racontez votre besoin avec vos mots. BienAIder pose les bonnes questions et construit la fiche de votre projet,
            que vous relirez avant toute décision de partage.
          </p>

          <form className="mt-8 rounded-3xl border border-line bg-surface p-4 shadow-2" onSubmit={start}>
            <label className="sr-only" htmlFor="project-idea">Décrivez votre idée ou votre problème</label>
            <textarea
              className="min-h-28 w-full resize-y bg-transparent p-3 text-base leading-7 text-ink outline-none placeholder:text-ink-3"
              id="project-idea"
              maxLength={4000}
              onChange={(event) => setText(event.target.value)}
              placeholder="Par exemple : je passe mes soirées à préparer mes devis…"
              required
              value={text}
            />
            <div className="flex flex-col justify-between gap-3 border-t border-line px-3 pt-4 sm:flex-row sm:items-center">
              <span className="text-sm text-ink-2">Quelques mots suffisent. Vous pourrez tout corriger.</span>
              <button
                className="min-h-11 rounded-xl bg-forest px-5 py-2.5 font-semibold text-white transition-colors hover:bg-forest-700 disabled:cursor-wait disabled:opacity-70"
                disabled={loading || !text.trim()}
                type="submit"
              >
                {loading ? "Préparation…" : "Commencer →"}
              </button>
            </div>
          </form>

          <div className="mt-5">
            <p className="text-sm text-ink-2">Ou commencez par une amorce, modifiable avant l’envoi :</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {starters.map((starter) => (
                <button
                  className="min-h-11 rounded-full border border-line-2 bg-surface px-4 py-2 text-sm text-ink-2 hover:border-forest hover:text-forest"
                  key={starter}
                  onClick={() => setText(`${starter} : `)}
                  type="button"
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-xl border border-danger/30 bg-danger-100 p-4 text-sm text-danger" role="alert">
              {error} {workspace && <Link className="font-semibold underline" href={workspace}>Ouvrir mon projet</Link>}
            </p>
          )}

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-2">
            <li>✓ Conversation privée</li>
            <li>✓ Rien n’est publié sans votre accord</li>
          </ul>
        </div>

        <div className="mx-auto w-full max-w-lg">
          <div className="rounded-3xl border border-line bg-surface p-6 shadow-2 sm:p-8">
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
          <p className="mt-4 text-center text-sm leading-6 text-ink-2">
            Une fiche claire, construite pendant la conversation et relue avant tout partage.
          </p>
        </div>
      </section>

      <section className="border-y border-line bg-surface-2">
        <div className="mx-auto grid max-w-7xl gap-8 px-6 py-10 md:grid-cols-3">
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
      <footer className="px-6 py-5 text-center text-xs text-ink-3">
        Conversation en mode démonstration · Aucun compte ni canal externe n’est connecté
      </footer>
    </main>
  );
}
