"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import type { CoreResult, ProjectFieldStatus, ProjectFieldValue } from "@/lib/conversation/contracts";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
};

type Fact = {
  id: string;
  field: { scope: string; key: string; blockId?: string };
  value: ProjectFieldValue;
  status: ProjectFieldStatus;
  source: { kind: "user" | "ai"; messageId: string };
};

type Conversation = {
  status: "resumed" | "not_found" | "expired";
  projectId: string;
  conversationId: string;
  projectVersion: number;
  maturity: string;
  summaryValidated: boolean;
  lastChannel: string | null;
  facts: Fact[];
  messages: Message[];
  quickActions: readonly { id: string; label: string }[];
};

const labels: Record<string, string> = {
  activite: "Votre activité",
  probleme: "Ce qui vous freine",
  utilisateurs: "Personnes concernées",
  objectif: "Votre objectif",
  actuel: "Comment vous faites aujourd’hui",
  perimetre: "Pour commencer",
  contraintes: "Vos contraintes",
  reussite: "Comment saurez-vous que ça marche ?",
  exclusions: "Pas pour l’instant",
  hypotheses: "À vérifier ensemble",
};

function displayValue(value: ProjectFieldValue): string {
  if (typeof value === "string") return value;
  if (value === null) return "À préciser";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export function ConversationWorkspace({
  conversationId,
  projectId,
}: {
  conversationId: string;
  projectId: string;
}) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(Boolean(conversationId));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const streamEnd = useRef<HTMLDivElement>(null);

  const readConversation = useCallback(async (): Promise<Conversation> => {
    const response = await fetch(`/api/conversations/${conversationId}`, { cache: "no-store" });
    const result = await response.json() as Conversation;
    if (!response.ok || result.status !== "resumed" || result.projectId !== projectId) {
      throw new Error(result.status === "expired"
        ? "Cette conversation a expiré."
        : "Cette conversation est introuvable ou n’est pas accessible depuis cette session.");
    }
    return result;
  }, [conversationId, projectId]);

  useEffect(() => {
    if (!conversationId) return;
    let active = true;
    void readConversation()
      .then((result) => {
        if (active) setConversation(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error
          ? cause.message
          : "Impossible de charger votre conversation. Vérifiez votre connexion puis réessayez.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [conversationId, readConversation]);

  useEffect(() => {
    streamEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [conversation?.messages.length, sending]);

  async function submit(content: { kind: "text"; text: string } | { kind: "quick_reply"; actionId: string }) {
    if (!conversation || sending) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: crypto.randomUUID(),
          expectedProjectVersion: conversation.projectVersion,
          content,
        }),
      });
      const result = await response.json() as CoreResult;
      if (result.status === "version_conflict") {
        setConversation(await readConversation());
        setError("Votre projet a changé. La conversation a été actualisée ; vérifiez votre réponse avant de la renvoyer.");
        return;
      }
      if (!response.ok || result.status !== "processed") {
        setError(result.status === "expired"
          ? "Cette conversation a expiré."
          : "Votre message n’a pas pu être envoyé. Vous pouvez réessayer.");
        return;
      }
      setConversation(await readConversation());
      setDraft("");
    } catch {
      setError("Une erreur est survenue pendant l’envoi. Vérifiez votre connexion puis réessayez.");
    } finally {
      setSending(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (text) void submit({ kind: "text", text });
  }

  const displayError = error || (!conversationId ? "Le lien de cette conversation est incomplet." : "");

  return (
    <main className="min-h-screen bg-paper">
      <header className="flex h-16 items-center justify-between border-b border-line bg-surface px-5 sm:px-8">
        <Link className="font-serif text-2xl font-semibold text-forest" href="/">Bien<em>AI</em>der</Link>
        <Link className="rounded-lg px-3 py-2 text-sm font-medium text-forest hover:bg-forest-50" href="/">
          Accueil
        </Link>
      </header>
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-7xl gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(17rem,.8fr)]">
        <section aria-label="Conversation avec BienAIder" className="flex min-h-[70vh] flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-1">
          <div className="border-b border-line px-5 py-4 sm:px-7">
            <p className="text-xs font-semibold uppercase tracking-wide text-forest">Votre projet · Conversation privée</p>
            <h1 className="mt-1 font-serif text-2xl text-ink">Clarifions votre idée ensemble</h1>
          </div>

          <div aria-live="polite" aria-relevant="additions text" className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-7">
            {loading && <p className="text-sm text-ink-2">Chargement de votre conversation…</p>}
            {!loading && !error && conversation?.messages.length === 0 && (
              <p className="max-w-xl rounded-2xl rounded-tl-sm bg-forest-50 p-4 leading-7 text-ink">
                Bonjour, racontez-moi ce que vous aimeriez améliorer ou construire. Quelques mots suffisent pour commencer.
              </p>
            )}
            {conversation?.messages.map((message) => (
              <article
                className={`max-w-2xl whitespace-pre-wrap rounded-2xl p-4 leading-7 ${
                  message.role === "user"
                    ? "ml-auto rounded-tr-sm bg-forest text-white"
                    : "rounded-tl-sm bg-forest-50 text-ink"
                }`}
                key={message.id}
              >
                {message.content}
              </article>
            ))}
            {sending && <p className="text-sm text-ink-2" role="status">BienAIder prépare une réponse…</p>}
            <div ref={streamEnd} />
          </div>

          {displayError && (
            <div className="mx-5 mb-3 rounded-xl border border-danger/30 bg-danger-100 p-3 text-sm text-danger sm:mx-7" role="alert">
              {displayError} {!conversation && <Link className="font-semibold underline" href="/">Retour à l’accueil</Link>}
              {!conversation && !conversationId && (
                <button className="ml-3 font-semibold underline" onClick={() => window.location.reload()} type="button">Réessayer</button>
              )}
            </div>
          )}

          {conversation && (
            <div className="border-t border-line p-4 sm:p-6">
              {conversation.quickActions.length > 0 && (
                <div aria-label="Réponses suggérées" className="mb-3 flex flex-wrap gap-2">
                  {conversation.quickActions.map((action) => (
                    <button
                      className="min-h-11 rounded-full border border-line-2 bg-surface px-4 py-2 text-sm text-forest hover:border-forest disabled:opacity-60"
                      disabled={sending}
                      key={action.id}
                      onClick={() => void submit({ kind: "quick_reply", actionId: action.id })}
                      type="button"
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              )}
              <form className="flex items-end gap-3 rounded-2xl border border-line-2 bg-white p-3 focus-within:border-forest" onSubmit={onSubmit}>
                <label className="sr-only" htmlFor="message">Votre réponse</label>
                <textarea
                  className="max-h-40 min-h-11 flex-1 resize-y bg-transparent px-2 py-2 leading-6 text-ink outline-none placeholder:text-ink-3"
                  disabled={sending || loading}
                  id="message"
                  maxLength={4000}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder="Votre réponse…"
                  value={draft}
                />
                <button
                  aria-label="Envoyer votre réponse"
                  className="min-h-11 min-w-11 rounded-xl bg-forest px-4 font-semibold text-white hover:bg-forest-700 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={sending || !draft.trim()}
                  type="submit"
                >
                  ↑
                </button>
              </form>
              <p className="mt-3 text-center text-xs text-ink-3">Conversation en mode démonstration · Entrée pour envoyer, Maj+Entrée pour une nouvelle ligne</p>
            </div>
          )}
        </section>

        <aside aria-label="Fiche du projet" className="rounded-3xl border border-line bg-surface p-5 shadow-1 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-forest">Votre fiche se remplit au fil de l’échange</p>
          <h2 className="mt-2 font-serif text-2xl text-ink">Votre projet</h2>
          {!conversation?.facts.length ? (
            <p className="mt-4 leading-7 text-ink-2">Les informations retenues apparaîtront ici. Vous gardez la main pour les corriger.</p>
          ) : (
            <dl className="mt-5 space-y-5">
              {conversation.facts.map((fact) => (
                <div className="border-t border-line pt-4" key={fact.id}>
                  <dt className="flex items-center gap-2 font-semibold text-ink">
                    <span aria-hidden="true" className="text-forest">✓</span>
                    {labels[fact.field.key] ?? fact.field.key}
                    {fact.status !== "confirmed" && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber">
                        {fact.status === "to_confirm" ? "À confirmer" : fact.status === "inferred" ? "Suggestion" : fact.status === "unknown" ? "À préciser" : "À arbitrer"}
                      </span>
                    )}
                  </dt>
                  <dd className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ink-2">{displayValue(fact.value)}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="mt-6 border-t border-line pt-4 text-sm text-ink-2">
            <p>Étape : {conversation?.maturity === "ready_to_share" ? "Projet prêt à relire" : conversation?.maturity === "need_clarified" ? "Besoin clarifié" : "Exploration"}</p>
            <p className="mt-1">Version {conversation?.projectVersion ?? "—"}</p>
            {conversation?.lastChannel && (
              <p className="mt-1">Dernier échange : {conversation.lastChannel === "web" ? "Web" : "WhatsApp (simulé)"}</p>
            )}
            <p className="mt-3 text-xs">Rien n’est publié ni partagé depuis cet espace.</p>
          </div>
          <button
            className="mt-5 min-h-11 w-full rounded-xl border border-line-2 px-4 py-2 text-sm font-medium text-forest hover:bg-forest-50"
            onClick={() => streamEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" })}
            type="button"
          >
            Revenir à la conversation
          </button>
        </aside>
      </div>
    </main>
  );
}
