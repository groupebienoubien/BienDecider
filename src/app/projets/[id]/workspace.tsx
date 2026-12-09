"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { ProjectDocuments } from "@/components/attachments/documents";
import { useAnnounce } from "@/components/site/live-region";
import type { CoreResult, ProjectBlock, ProjectFact, ProjectFieldRef, ProjectMaturity, ResponseCard, ResponseDisplay } from "@/lib/conversation/contracts";
import {
  activeIdeasMessageId, channelMetadata, companionUnavailableMessage, companionWritingLabel,
  displayValue, factStatusLabels, groupFacts, recapText, universalLabels, type ProjectAccess,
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
  title: string | null;
  canUndo: boolean;
  engine: "rules" | "llm";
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
  correction,
  developers,
  projectId,
}: {
  access: ProjectAccess;
  conversationId: string;
  correction?: { fieldKey: string; blockId?: string; blockTitle?: boolean };
  developers?: { pending: number };
  projectId: string;
}) {
  const announce = useAnnounce();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(Boolean(conversationId));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [welcome, setWelcome] = useState("");
  const [editing, setEditing] = useState<{ field: ProjectFieldRef; label: string; value: string } | null>(null);
  const [titleDraft, setTitleDraft] = useState<{ value: string; blockId?: string } | null>(null);
  const [editError, setEditError] = useState("");
  const stream = useRef<HTMLDivElement>(null);
  const projectSheet = useRef<HTMLElement>(null);
  const sheetDialog = useRef<HTMLDialogElement>(null);
  const correctionPending = useRef(false);
  const scrolled = useRef(false);
  const [animateFrom, setAnimateFrom] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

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
        if (active) {
          setConversation(result);
          setAnimateFrom(result.messages.length);
          if (correction) {
            if (correction.fieldKey === "title" && (!correction.blockId || correction.blockTitle)) {
              const block = result.blocks.find(({ id, active }) => active && id === correction.blockId);
              if (!correction.blockId || block) {
                setTitleDraft({ value: block?.title ?? result.title ?? "", blockId: block?.id });
                correctionPending.current = true;
              }
            } else {
              const fact = result.facts.find(({ field }) => field.key === correction.fieldKey &&
                (correction.blockId ? field.scope === "specialized" && field.blockId === correction.blockId : field.scope === "universal"));
              if (fact) {
                const field = fact.field;
                const facts = result.facts.filter((item) => item.field.key === field.key && item.field.scope === field.scope &&
                  (field.scope === "universal" || item.field.scope === "specialized" && item.field.blockId === field.blockId));
                setEditing({
                  field,
                  label: field.scope === "universal" ? universalLabels[field.key] : field.key,
                  value: facts.map(({ value }) => displayValue(value)).join("\n"),
                });
                correctionPending.current = true;
              }
            }
          }
          const key = `bienaider-welcome:${conversationId}`;
          if (result.messages.length && !sessionStorage.getItem(key)) {
            void fetch(`/api/conversations/${conversationId}/resume`, { method: "POST" })
              .then(async (response) => {
                if (!response.ok) throw new Error("Impossible de préparer votre reprise.");
                const welcome = await response.json() as { text: string | null };
                if (active) {
                  sessionStorage.setItem(key, "1");
                  setWelcome(welcome.text ?? "");
                }
              })
              .catch((cause: unknown) => {
                if (active) setError(cause instanceof Error ? cause.message : "Impossible de préparer votre reprise.");
              });
          }
        }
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
  }, [conversationId, readConversation, correction]);

  useEffect(() => {
    if (!conversation || !correctionPending.current) return;
    correctionPending.current = false;
    if (matchMedia("(max-width: 1023px)").matches) sheetDialog.current?.showModal();
  }, [conversation]);

  useEffect(() => {
    const element = stream.current;
    if (!element) return;
    // The first positioning is instant; later turns glide unless reduced motion is requested.
    const smooth = scrolled.current && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollTo({ top: element.scrollHeight, behavior: smooth ? "smooth" : "instant" });
    if (conversation) scrolled.current = true;
  }, [conversation, conversation?.messages.length, sending]);

  async function submit(
    content: { kind: "text"; text: string } | { kind: "quick_reply"; actionId: string }, label?: string,
  ) {
    if (!conversation || sending) return;
    const before = conversation;
    const shown = content.kind === "text" ? content.text
      : label ?? conversation.quickActions.find(({ id }) => id === content.actionId)?.label ?? "";
    const rollback = () => {
      setConversation((current) => current && {
        ...current, messages: before.messages, quickActions: before.quickActions,
      });
      if (content.kind === "text") setDraft((previous) => previous || content.text);
    };
    setSending(true);
    announce(companionWritingLabel);
    setError("");
    setCopied(false);
    if (content.kind === "text") setDraft("");
    setConversation({
      ...conversation, quickActions: [],
      messages: [...conversation.messages, {
        id: `pending-${crypto.randomUUID()}`, role: "user", content: shown, createdAt: new Date().toISOString(),
      }],
    });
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
        rollback();
        setError(companionUnavailableMessage(result.reason));
        return;
      }
      if (result.status === "version_conflict") {
        setConversation(await readConversation());
        if (content.kind === "text") setDraft((previous) => previous || content.text);
        setError("Votre projet a changé dans un autre onglet. La fiche a été actualisée ; votre saisie est conservée.");
        return;
      }
      if (!response.ok || result.status !== "processed") {
        rollback();
        setError(result.status === "expired"
          ? "Cette conversation a expiré."
          : "Votre message n’a pas pu être envoyé. Vous pouvez réessayer.");
        return;
      }
      setConversation(await readConversation());
      reply = `BienDecider : ${result.response.text}`;
    } catch {
      rollback();
      setError("Une erreur est survenue pendant l’envoi. Vérifiez votre connexion puis réessayez.");
    } finally {
      setSending(false);
      announce(reply);
    }
  }

  async function copyRecap(rows: RecapRows) {
    try {
      await navigator.clipboard.writeText(recapText(rows));
      setCopied(true);
      announce("Récapitulatif copié.");
    } catch {
      setError("La copie a échoué. Sélectionnez le récapitulatif pour le copier manuellement.");
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (text) void submit({ kind: "text", text });
  }

  async function mutate(url: string, method: "POST" | "PATCH", input: Record<string, unknown>) {
    if (!conversation || sending) return;
    setSending(true);
    setEditError("");
    setError("");
    try {
      const response = await fetch(url, {
        method, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, expectedProjectVersion: conversation.projectVersion }),
      });
      const result = await response.json() as { status: string; text?: string };
      if (result.status === "version_conflict") {
        setConversation(await readConversation());
        setError("Votre projet a changé dans un autre onglet. La fiche a été actualisée ; votre saisie est conservée.");
        return;
      }
      if (!response.ok) {
        setEditError(result.status === "invalid_input"
          ? "Vérifiez votre saisie : 20 lignes de 500 caractères au plus, titre de 90 caractères au plus."
          : "Cette modification est impossible. Rechargez la fiche avant de réessayer.");
        return;
      }
      setConversation(await readConversation());
      setEditing(null);
      setTitleDraft(null);
      if (result.status === "undone" && result.text !== undefined) setDraft(result.text);
      announce(result.status === "undone" ? "Le dernier échange a été annulé." : "Votre fiche a été enregistrée.");
    } catch {
      setEditError("Enregistrement impossible. Vérifiez votre connexion puis réessayez ; votre saisie est conservée.");
    } finally { setSending(false); }
  }

  function editField(field: ProjectFieldRef, label: string) {
    if (!conversation) return;
    const facts = conversation.facts.filter((fact) => fact.field.scope === field.scope && fact.field.key === field.key &&
      (field.scope === "universal" || (fact.field.scope === "specialized" && fact.field.blockId === field.blockId)));
    setEditing({ field, label, value: facts.map((fact) => displayValue(fact.value)).join("\n") });
    setEditError("");
  }

  function showMessage(messageId: string, block: ScrollLogicalPosition = "center") {
    sheetDialog.current?.close();
    const message = document.getElementById(`message-${messageId}`);
    message?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block });
    message?.focus({ preventScroll: true });
  }

  function showSheet() {
    const sheet = projectSheet.current;
    if (sheet?.getClientRects().length) {
      sheet.scrollTop = 0;
      sheet.focus({ preventScroll: true });
    } else {
      sheetDialog.current?.showModal();
    }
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
  const lastRecapId = conversation?.messages.findLast((message) => message.display?.card?.type === "recap")?.id;
  const decide = (actionId: string, label: string) => {
    sheetDialog.current?.close();
    void submit({ kind: "quick_reply", actionId }, label);
  };
  const lastExchangeDate = lastMessage && new Date(lastMessage.createdAt);
  const factGroups = conversation ? groupFacts(conversation.facts, conversation.blocks) : [];
  const missingFields = (Object.keys(universalLabels) as (keyof typeof universalLabels)[]).filter((key) =>
    !conversation?.facts.some((fact) => fact.field.scope === "universal" && fact.field.key === key));
  const required = maturityIndex < 1 ? ["activite", "probleme", "utilisateurs", "objectif"]
    : ["actuel", "perimetre", "contraintes", "reussite"];
  const maturityMissing = required.filter((key) => {
    const items = conversation?.facts.filter((fact) => fact.field.scope === "universal" && fact.field.key === key) ?? [];
    return !items.length || items.some((fact) => fact.status !== "confirmed" && fact.status !== "inferred" &&
      !(fact.status === "unknown" && ["actuel", "contraintes", "reussite"].includes(key)));
  });
  const sheet = (
    <>
      <p className="web-eyebrow">Votre projet</p>
      <h2 className="break-words font-serif text-[1.3rem] font-semibold text-ink">{conversation?.title || "Votre fiche se remplit au fil de l’échange"}</h2>
      {conversation && (
        titleDraft === null ? (
          <button className="min-h-11 text-sm font-semibold text-forest underline" onClick={() => setTitleDraft({ value: conversation.title ?? "" })} type="button">Renommer le projet</button>
        ) : (
          <form className="mt-3 grid gap-2" onSubmit={(event) => {
            event.preventDefault();
            void mutate(`/api/projects/${projectId}`, "PATCH", { title: titleDraft.value, blockId: titleDraft.blockId });
          }}>
            <label className="text-sm font-semibold">{titleDraft.blockId ? "Titre du bloc" : "Titre du projet"}
              <input autoFocus className="mt-1 min-h-11 w-full rounded-md border border-line-2 bg-white p-2" maxLength={90} onChange={(event) => setTitleDraft({ ...titleDraft, value: event.target.value })} value={titleDraft.value} />
            </label>
            <div className="flex flex-wrap gap-3">
              <button className="min-h-11 font-semibold text-forest" disabled={sending}>Enregistrer le titre</button>
              <button className="min-h-11 text-ink-2" onClick={() => setTitleDraft(null)} type="button">Annuler le titre</button>
            </div>
          </form>
        )
      )}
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
      {conversation && (
        <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-forest underline"
          href={`/projets/${projectId}/partager?conversation=${conversationId}`}>
          Proposer à des développeurs
        </Link>
      )}
      {conversation && developers && (
        <Link className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-forest underline"
          href={`/projets/${projectId}/developpeurs`}>
          Développeurs intéressés ({developers.pending} en attente)
        </Link>
      )}
      {conversation && maturityIndex < 2 && (
        <p className="text-sm leading-snug text-ink-2">
          À compléter : {maturityMissing.length
            ? maturityMissing.map((key) => universalLabels[key as keyof typeof universalLabels]).join(", ")
            : "confirmer les points ouverts, puis valider le récapitulatif."}
        </p>
      )}
      {editing && (
        <form aria-label={`Modifier ${editing.label}`} className="mt-5 grid gap-2 rounded-md border border-line-2 p-3" onSubmit={(event) => {
          event.preventDefault();
          void mutate(`/api/projects/${projectId}/edits`, "POST", { field: editing.field, lines: editing.value.split("\n") });
        }}>
          <label className="text-sm font-semibold">{editing.label} — une idée par ligne
            <textarea autoFocus aria-invalid={Boolean(editError)} className="mt-2 min-h-28 w-full rounded-md border border-line-2 bg-white p-2" onChange={(event) => setEditing({ ...editing, value: event.target.value })} value={editing.value} />
          </label>
          <p className="text-xs text-ink-3">Videz la rubrique pour la retirer. 20 lignes de 500 caractères au plus.</p>
          <div className="flex flex-wrap gap-3">
            <button className="min-h-11 font-semibold text-forest" disabled={sending}>Enregistrer la rubrique</button>
            <button className="min-h-11 text-ink-2" onClick={() => setEditing(null)} type="button">Annuler la modification</button>
          </div>
        </form>
      )}
      {editError && <p className="mt-3 text-sm text-danger" role="alert">{editError}</p>}
      {factGroups.length === 0 ? (
        <p className="mt-3 text-sm leading-snug text-ink-3">La fiche se remplit au fil de l’échange.</p>
      ) : (
        <div className="mt-2">
          {factGroups.map(({ id, label, facts }) => {
            const confirmed = facts.length > 0 && facts.every((fact) => fact.status === "confirmed");
            return (
              <section aria-label={label} className="web-fact-group" id={`rubrique-${id.replaceAll(":", "-")}`} key={id}>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <span aria-hidden="true" className={`web-fact-mark ${confirmed ? "confirmed" : ""}`}>
                    {confirmed ? "✓" : "?"}
                  </span>
                  {label}
                  {facts[0]?.field.scope === "universal" && (
                    <button aria-label={`Modifier ${label}`} className="ml-auto min-h-11 text-xs text-forest underline" disabled={sending} onClick={() => editField(facts[0].field, label)} type="button">Modifier</button>
                  )}
                </h3>
                <ul>
                  {facts.map((fact) => (
                    <li className="flex flex-wrap items-center gap-x-2 text-sm leading-snug" key={fact.id}>
                      <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                        {fact.field.scope === "specialized" && <span className="font-medium">{fact.field.key} : </span>}
                        {displayValue(fact.value)}
                      </span>
                      {fact.status !== "confirmed" && (
                        <span className={`rounded-full px-2 py-0.5 text-xs ${fact.status === "inferred" ? "bg-paper text-ink-2" : "bg-amber-100 text-amber"}`}>
                          {factStatusLabels[fact.status]}
                        </span>
                      )}
                      {fact.source.kind === "sheet" ? (
                        <span className="text-xs text-ink-3">Modifié</span>
                      ) : (
                        <button aria-label={`Voir l’origine : ${displayValue(fact.value)}`} className="min-h-11 min-w-11 text-xs text-forest underline" onClick={() => { if (fact.source.kind !== "sheet") showMessage(fact.source.messageId); }} type="button">Origine</button>
                      )}
                      {fact.field.scope === "specialized" && (
                        <button aria-label={`Modifier ${fact.field.key}`} className="min-h-11 text-xs text-forest underline" disabled={sending} onClick={() => editField(fact.field, fact.field.key)} type="button">Modifier</button>
                      )}
                      {conversation?.engine === "llm" && (fact.status === "inferred" || fact.status === "to_confirm") && (
                        <span className="flex gap-3">
                          <button aria-label={`Confirmer : ${displayValue(fact.value)}`} className="min-h-11 text-xs font-semibold text-forest underline" disabled={sending} onClick={() => decide(`confirm:${fact.id}`, `Je confirme : ${displayValue(fact.value)}`)} type="button">Confirmer</button>
                          <button aria-label={`Retirer : ${displayValue(fact.value)}`} className="min-h-11 text-xs text-ink-2 underline" disabled={sending} onClick={() => decide(`reject:${fact.id}`, `Je rejette : ${displayValue(fact.value)}`)} type="button">Retirer</button>
                        </span>
                      )}
                      {conversation?.engine === "llm" && fact.status === "conflicted" && (
                        <span className="flex gap-3">
                          <button aria-label={`Retenir : ${displayValue(fact.value)}`} className="min-h-11 text-xs font-semibold text-forest underline" disabled={sending} onClick={() => decide(`replace:${fact.id}`, `Je remplace par : ${displayValue(fact.value)}`)} type="button">Retenir</button>
                          <button aria-label={`Garder la précédente au lieu de : ${displayValue(fact.value)}`} className="min-h-11 text-xs text-ink-2 underline" disabled={sending} onClick={() => decide(`keep:${fact.id}`, "Je garde l’information précédente")} type="button">Garder la précédente</button>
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
      {conversation && missingFields.length > 0 && (
        <section aria-label="Encore à aborder" className="mt-5 border-t border-line pt-4">
          <h3 className="text-sm font-semibold">Encore à aborder</h3>
          <ul>{missingFields.map((key) => (
            <li key={key}><button className="min-h-11 text-left text-sm text-forest underline" disabled={sending} onClick={() => editField({ scope: "universal", key }, universalLabels[key])} type="button">{universalLabels[key]}</button></li>
          ))}</ul>
        </section>
      )}
      {conversation?.blocks.filter((block) => block.active).map((block) => (
        <form className="mt-3 flex flex-wrap gap-2" key={block.id} onSubmit={(event) => {
          event.preventDefault();
          const key = new FormData(event.currentTarget).get("fieldKey");
          if (typeof key === "string" && key.trim()) editField({ scope: "specialized", blockId: block.id, key: key.trim() }, key.trim());
        }}>
          <label className="min-w-0 flex-1 text-xs">Ajouter un champ à {block.title}
            <input className="mt-1 min-h-11 w-full rounded border border-line-2 p-2" maxLength={80} name="fieldKey" required />
          </label>
          <button className="min-h-11 text-sm text-forest underline">Ajouter</button>
        </form>
      ))}
      {conversation && (
        <ProjectDocuments projectId={projectId} />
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
      <p className="web-sheet-note">Rien n’est publié ni partagé depuis cet espace. WhatsApp reste simulé en local uniquement.</p>
    </>
  );

  return (
    <>
      <main className="web-workspace" id="contenu" tabIndex={-1}>
        <section aria-label="Conversation avec BienDecider" className="web-conversation">
          <h1 className="sr-only">Conversation avec BienDecider</h1>

          <div aria-label="Historique de la conversation" className="web-stream" ref={stream} tabIndex={0}>
            <div className="web-stream-inner">
            {loading && <p className="text-sm text-ink-2">Chargement de votre conversation…</p>}
            {!loading && !error && conversation?.messages.length === 0 && (
              <p className="max-w-xl leading-7 text-ink">
                Bonjour, racontez-moi ce que vous aimeriez améliorer ou construire. Quelques mots suffisent pour commencer.
              </p>
            )}
            {conversation?.messages.map((message, index) => (
              <article
                className={`web-message ${message.role}${animateFrom !== null && index >= animateFrom ? " enter" : ""}`}
                id={`message-${message.id}`}
                tabIndex={-1}
                key={message.id}
              >
                {message.role === "assistant" && <span aria-hidden="true" className="web-avatar"><BrandMark /></span>}
                <div className="web-msg-body">
                  <span className="sr-only">{message.role === "user" ? "Vous" : "BienDecider"} : </span>
                  {message.display && message.display.notes.length > 0 && (
                    <ul aria-label="Ajouté à votre fiche" className="web-notes">
                      {message.display.notes.map((note, index) => (
                        <li key={index}>
                          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 4.5 4.5L19 7" /></svg>
                          <b>{note.label}</b>
                          <span className="web-note-sep"> · </span>
                          <span>{note.value}</span>
                          {note.status !== "confirmed" && <> <em>({factStatusLabels[note.status].toLocaleLowerCase("fr-FR")})</em></>}
                        </li>
                      ))}
                    </ul>
                  )}
                  {message.display?.card ? (
                    <RichCard
                      card={message.display.card}
                      copied={copied}
                      onChoose={message.id === activeIdeasId && !sending
                        ? (n) => void submit({ kind: "text", text: `La piste ${n}` })
                        : undefined}
                      onCopy={message.id === lastRecapId && conversation.summaryValidated ? copyRecap : undefined}
                    />
                  ) : (
                    <div className="web-bubble">{message.content}</div>
                  )}
                </div>
              </article>
            ))}
            {welcome && <p className="my-4 rounded-lg bg-paper p-4 text-sm text-ink-2" role="status">{welcome}</p>}
            {sending && (
              <div className="web-message assistant enter web-typing">
                <span aria-hidden="true" className="web-avatar"><BrandMark /></span>
                <p className="web-bubble"><span className="sr-only">{companionWritingLabel}</span><i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" /></p>
              </div>
            )}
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
              <div className="mb-2 flex flex-wrap gap-2">
                <button className="min-h-11 rounded-full bg-forest px-3 text-sm font-semibold text-white hover:bg-forest-700" onClick={showSheet} type="button">Voir ma fiche</button>
                {lastRecapId && (
                  <button className="min-h-11 rounded-full border border-forest bg-surface px-3 text-sm font-semibold text-forest hover:bg-forest-50" onClick={() => showMessage(lastRecapId, "start")} type="button">Voir le récapitulatif</button>
                )}
              </div>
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
                <p>{conversation.engine === "llm" ? "Réponses générées par IA" : "Conversation simulée"}<span className="hidden sm:inline"> · Entrée pour envoyer, Maj+Entrée pour une nouvelle ligne</span></p>
                <button className="min-h-11 text-forest underline disabled:opacity-40" disabled={sending || !conversation.canUndo} onClick={() => void mutate(`/api/conversations/${conversationId}/undo`, "POST", {})} type="button">Annuler mon dernier message</button>
              </div>
            </div>
          )}
        </section>

        <aside aria-label="Fiche du projet" className="web-project-sheet" ref={projectSheet} tabIndex={-1}>{sheet}</aside>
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

type RecapRows = Extract<ResponseCard, { type: "recap" }>["rows"];

function recapSections(rows: RecapRows) {
  const sections: { section?: string; rows: RecapRows[number][] }[] = [];
  for (const row of rows) {
    const last = sections.at(-1);
    if (last && last.section === row.section) last.rows.push(row);
    else sections.push({ section: row.section, rows: [row] });
  }
  return sections;
}

function RichCard({ card, copied, onChoose, onCopy }: {
  card: ResponseCard; copied?: boolean; onChoose?: (n: number) => void; onCopy?: (rows: RecapRows) => void;
}) {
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
        <div className="web-recap">
          {recapSections(card.rows).map(({ section, rows }) => (
            <section aria-label={section} key={section ?? ""}>
              {section && <h4 className="web-recap-section">{section}</h4>}
              <dl>
                {rows.map((row) => (
                  <div key={row.label}>
                    <dt>{row.label}<span className="sr-only"> : </span></dt>
                    <dd>{row.values.map((value, position) => (
                      <span className="block" key={position}>{value}{position < row.values.length - 1 && <span className="sr-only"> · </span>}</span>
                    ))}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
      {card.type === "recap" && onCopy ? (
        <p className="ask flex flex-wrap items-center gap-3">
          <button className="web-choose" onClick={() => onCopy(card.rows)} type="button">Copier le récapitulatif</button>
          {copied && <span className="text-sm font-normal text-ink-2">Copié, vous pouvez le coller où vous voulez.</span>}
        </p>
      ) : (
        <p className="ask">{card.ask}</p>
      )}
    </div>
  );
}
