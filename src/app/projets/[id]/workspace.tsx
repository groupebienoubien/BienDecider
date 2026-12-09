"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useAnnounce } from "@/components/site/live-region";
import type { CoreResult, ProjectBlock, ProjectFact, ProjectMaturity, ResponseCard, ResponseDisplay } from "@/lib/conversation/contracts";
import {
  activeIdeasMessageId, channelMetadata, companionUnavailableMessage, companionWritingLabel,
  displayValue, factStatusLabels, groupFacts, type ProjectAccess,
} from "@/lib/conversation/web-presentation.mts";
import { BrandMark } from "../../web-brand";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  display?: ResponseDisplay;
};

type Conversation = {
  status: "resumed" | "not_found" | "expired";
  projectId: string;
  conversationId: string;
  projectVersion: number;
  maturity: ProjectMaturity;
  summaryValidated: boolean;
  lastChannel: string | null;
  facts: ProjectFact[];
  blocks: ProjectBlock[];
  messages: Message[];
  quickActions: readonly { id: string; label: string }[];
};

export function ConversationWorkspace({
  access,
  conversationId,
  projectId,
}: {
  access: ProjectAccess;
  conversationId: string;
  projectId: string;
}) {
  const announce = useAnnounce();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(Boolean(conversationId));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const stream = useRef<HTMLDivElement>(null);
  const sheetDialog = useRef<HTMLDialogElement>(null);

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
    const element = stream.current;
    element?.scrollTo({ top: element.scrollHeight });
  }, [conversation?.messages.length, sending]);

  async function submit(content: { kind: "text"; text: string } | { kind: "quick_reply"; actionId: string }) {
    if (!conversation || sending) return;
    setSending(true);
    announce(companionWritingLabel);
    setError("");
    let reply = "";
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
      if (result.status === "engine_unavailable") {
        setError(companionUnavailableMessage(result.reason));
        if (content.kind === "text") setDraft((previous) => previous || content.text);
        return;
      }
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
      reply = `BienAIder : ${result.response.text}`;
      setDraft("");
    } catch {
      setError("Une erreur est survenue pendant l’envoi. Vérifiez votre connexion puis réessayez.");
    } finally {
      setSending(false);
      announce(reply);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (text) void submit({ kind: "text", text });
  }

  const displayError = error || (!conversationId ? "Le lien de cette conversation est incomplet." : "");
  const metadata = channelMetadata(conversation?.lastChannel ?? null, access);
  const maturityLevels = [
    ["exploration", "Exploration"],
    ["need_clarified", "Besoin clarifié"],
    ["ready_to_share", "Prêt à relire"],
  ] as const;
  const maturityIndex = maturityLevels.findIndex(([value]) => value === conversation?.maturity);
  const lastMessage = conversation?.messages.at(-1);
  const activeIdeasId = conversation ? activeIdeasMessageId(conversation.messages) : null;
  const lastExchangeDate = lastMessage && new Date(lastMessage.createdAt);
  const factGroups = conversation ? groupFacts(conversation.facts, conversation.blocks) : [];
  const sheet = (
    <>
      <p className="web-eyebrow">Votre projet</p>
      <h2 className="font-serif text-[1.3rem] font-semibold text-ink">Votre fiche se remplit au fil de l’échange</h2>
      {conversation && (
        <div aria-label={`Maturité : ${maturityLevels[maturityIndex]?.[1] ?? "Exploration"}`} className="web-maturity" role="img">
          {maturityLevels.map(([value, label], index) => (
            <div key={value}>
              <span className={index <= maturityIndex ? "on" : ""} />
              <p className={value === conversation.maturity ? "font-semibold text-ink" : ""}>{label}</p>
            </div>
          ))}
        </div>
      )}
      {factGroups.length === 0 ? (
        <p className="mt-5 text-sm leading-7 text-ink-3">Les informations retenues apparaîtront ici. Vous gardez la main pour les corriger dans la conversation.</p>
      ) : (
        <div className="mt-5">
          {factGroups.map(({ id, label, facts }) => {
            const confirmed = facts.length > 0 && facts.every((fact) => fact.status === "confirmed");
            return (
              <section aria-label={label} className="web-fact-group" key={id}>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <span aria-hidden="true" className={`web-fact-mark ${confirmed ? "confirmed" : ""}`}>
                    {confirmed ? "✓" : "?"}
                  </span>
                  {label}
                </h3>
                <ul className="mt-2 space-y-2">
                  {facts.map((fact) => (
                    <li className="flex flex-wrap items-baseline gap-2 text-sm leading-6" key={fact.id}>
                      <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                        {fact.field.scope === "specialized" && <span className="font-medium">{fact.field.key} : </span>}
                        {displayValue(fact.value)}
                      </span>
                      {fact.status !== "confirmed" && (
                        <span className={`rounded-full px-2 py-0.5 text-xs ${fact.status === "inferred" ? "bg-paper text-ink-2" : "bg-amber-100 text-amber"}`}>
                          {factStatusLabels[fact.status]}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      {conversation && (
        <dl aria-label="Informations de session et de canal" className="mt-6 space-y-2 border-t border-line pt-4 text-xs leading-5 text-ink-3">
          <div><dt className="inline">Version du projet : </dt><dd className="inline">{conversation.projectVersion}</dd></div>
          <div><dt className="inline">Statut du canal : </dt><dd className="inline">{metadata.channelStatus}</dd></div>
          <div>
            <dt className="inline">Dernier échange : </dt><dd className="inline">{metadata.lastExchange}
              {lastExchangeDate && !Number.isNaN(lastExchangeDate.getTime()) && (
                <> · <time dateTime={lastMessage.createdAt}>{lastExchangeDate.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</time></>
              )}
            </dd>
          </div>
          <div><dt className="inline">Accès : </dt>          <dd className="inline">{metadata.access}</dd></div>
        </dl>
      )}
                <p className="web-sheet-note">Rien n’est publié ni partagé depuis cet espace. Le rattachement d’un canal externe n’est pas disponible dans cette tranche.</p>
    </>
  );

  return (
    <>
      <main className="web-workspace" id="contenu" tabIndex={-1}>
        <section aria-label="Conversation avec BienAIder" className="web-conversation">
          <h1 className="sr-only">Conversation avec BienAIder</h1>

          <div aria-label="Historique de la conversation" className="web-stream" ref={stream} tabIndex={0}>
            <div className="web-stream-inner">
            {loading && <p className="text-sm text-ink-2">Chargement de votre conversation…</p>}
            {!loading && !error && conversation?.messages.length === 0 && (
              <p className="max-w-xl leading-7 text-ink">
                Bonjour, racontez-moi ce que vous aimeriez améliorer ou construire. Quelques mots suffisent pour commencer.
              </p>
            )}
            {conversation?.messages.map((message) => (
              <article
                className={`web-message ${message.role}`}
                key={message.id}
              >
                {message.role === "assistant" && <span aria-hidden="true" className="web-avatar"><BrandMark /></span>}
                <div className="web-msg-body">
                  <span className="sr-only">{message.role === "user" ? "Vous" : "BienAIder"} : </span>
                  {message.display && message.display.notes.length > 0 && (
                    <ul aria-label="Ajouté à votre fiche" className="web-notes">
                      {message.display.notes.map((note, index) => (
                        <li key={index}>
                          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 4.5 4.5L19 7" /></svg>
                          <b>{note.label}</b>
                          <span>{note.value}</span>
                          {note.status !== "confirmed" && <em>{factStatusLabels[note.status].toLocaleLowerCase("fr-FR")}</em>}
                        </li>
                      ))}
                    </ul>
                  )}
                  {message.display?.card ? (
                    <RichCard
                      card={message.display.card}
                      onChoose={message.id === activeIdeasId && !sending
                        ? (n) => void submit({ kind: "text", text: `La piste ${n}` })
                        : undefined}
                    />
                  ) : (
                    <div className="web-bubble">{message.content}</div>
                  )}
                </div>
              </article>
            ))}
            {sending && <p className="text-sm text-ink-2">{companionWritingLabel}</p>}
            </div>
          </div>

          {displayError && (
            <div className="mx-5 mb-3 rounded-xl border border-danger/30 bg-danger-100 p-3 text-sm text-danger sm:mx-7" role="alert">
              {displayError} {!conversation && <Link className="font-semibold underline" href="/">Retour à l’accueil</Link>}
              {!conversation && conversationId && (
                <button className="ml-3 font-semibold underline" onClick={() => window.location.reload()} type="button">Réessayer</button>
              )}
            </div>
          )}

          {conversation && (
            <div className="web-dock">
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
              <form className="flex items-end gap-3 rounded-[22px] border border-line-2 bg-surface p-3 shadow-2 focus-within:border-forest focus-within:ring-4 focus-within:ring-sage-100" onSubmit={onSubmit}>
                <label className="sr-only" htmlFor="message">Votre réponse</label>
                <textarea
                  className="max-h-40 min-h-11 min-w-0 flex-1 resize-y bg-transparent px-2 py-2 leading-6 text-ink outline-none placeholder:text-ink-3"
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
                  className="h-11 w-11 shrink-0 rounded-full bg-forest font-semibold text-white hover:bg-forest-700 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={sending || !draft.trim()}
                  type="submit"
                >
                  ↑
                </button>
              </form>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-3">
                <p>Conversation simulée<span className="hidden sm:inline"> · Entrée pour envoyer, Maj+Entrée pour une nouvelle ligne</span></p>
                <button className="web-sheet-toggle min-h-11 font-semibold text-forest underline" onClick={() => sheetDialog.current?.showModal()} type="button">Voir ma fiche</button>
              </div>
            </div>
          )}
        </section>

        <aside aria-label="Fiche du projet" className="web-project-sheet">{sheet}</aside>
      </main>
      <dialog
        aria-label="Fiche du projet"
        className="web-project-dialog"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.currentTarget.close();
          }
        }}
        ref={sheetDialog}
      >
        <button aria-label="Fermer la fiche" className="float-right min-h-11 min-w-11 rounded-full text-xl hover:bg-forest-50" onClick={() => sheetDialog.current?.close()} type="button">×</button>
        {sheet}
      </dialog>
    </>
  );
}

function RichCard({ card, onChoose }: { card: ResponseCard; onChoose?: (n: number) => void }) {
  return (
    <div className="web-bubble rich">
      {card.lead && <p>{card.lead}</p>}
      <p>{card.intro}</p>
      {card.type === "ideas" ? (
        <ol className="web-ideas">
          {card.items.map((item) => (
            <li key={item.n}>
              <div className="flex items-center justify-between gap-3">
                <span className={`web-tag ${item.n === 1 ? "ok" : item.n === 2 ? "" : "neutral"}`}>{item.kind}</span>
                {onChoose && (
                  <button
                    aria-label={`Choisir la piste ${item.n} : ${item.title}`}
                    className="web-choose"
                    onClick={() => onChoose(item.n)}
                    type="button"
                  >
                    Choisir
                  </button>
                )}
              </div>
              <h4>{item.title}</h4>
              <p>{item.why}</p>
              <p className="limit"><b>Limite :</b> {item.limit}</p>
            </li>
          ))}
        </ol>
      ) : (
        <dl className="web-recap">
          {card.rows.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>{row.values.map((value, index) => <span className="block" key={index}>{value}</span>)}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="ask">{card.ask}</p>
    </div>
  );
}
