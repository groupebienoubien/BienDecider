"use client";

import { useRouter } from "next/navigation";
import { useActionState, useId, useRef, useState, type FormEvent } from "react";
import { expressInterestAction, sendThreadMessageAction } from "@/app/developpeurs/actions";
import { AccountForm, initialFormState, Submit, type FormState } from "@/components/account/form";
import { FilePicker } from "@/components/attachments/documents";
import { sensitiveWarning } from "@/components/attachments/file-link";
import { deleteFile, errorText, uploadFile } from "@/lib/attachments/client";
import { formatSize, maxFilesPerContext } from "@/lib/attachments/rules";

function MessageField({ label, hint, state }: { label: string; hint?: string; state: FormState }) {
  const id = useId();
  const error = state.errors?.message;
  const described = [hint && `${id}-aide`, error && `${id}-erreur`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="grid gap-1.5">
      <label className="font-semibold text-ink" htmlFor={id}>{label}</label>
      {hint && <small className="text-ink-3" id={`${id}-aide`}>{hint}</small>}
      <textarea
        aria-describedby={described}
        aria-invalid={error ? true : undefined}
        className="min-h-28 rounded-md border border-line-2 bg-white p-3 aria-[invalid=true]:border-danger"
        defaultValue={state.values?.message}
        id={id}
        maxLength={2000}
        name="message"
        required
      />
      {error && <small className="text-danger" id={`${id}-erreur`}>{error}</small>}
    </div>
  );
}

export function ExpressForm({ target, retour }: {
  target: { publicationId: string } | { token: string };
  retour: string;
}) {
  const [state, action] = useActionState(expressInterestAction, initialFormState);
  return (
    <AccountForm action={action} label="Se manifester" state={state}>
      {"token" in target
        ? <input name="token" type="hidden" value={target.token} />
        : <input name="publicationId" type="hidden" value={target.publicationId} />}
      <input name="retour" type="hidden" value={retour} />
      <MessageField
        hint="Présentez-vous et dites ce qui vous intéresse dans ce projet. Le porteur décide ensuite d’échanger ou non."
        label="Message de présentation" state={state}
      />
      <Submit>Se manifester</Submit>
    </AccountForm>
  );
}

export function MessageForm({ interestId, retour, projectDocuments = [] }: {
  interestId: string;
  retour: string;
  projectDocuments?: { id: string; name: string; size: number }[];
}) {
  const router = useRouter();
  const id = useId();
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [documents, setDocuments] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [closed, setClosed] = useState(false);
  // Files already stored as drafts, and the key that makes a retry idempotent.
  const uploaded = useRef(new Map<File, string>());
  const clientKey = useRef<string | null>(null);

  function changeFiles(next: File[]) {
    for (const [file, draftId] of uploaded.current) {
      if (!next.includes(file)) {
        uploaded.current.delete(file);
        void deleteFile(draftId).catch(() => undefined);
      }
    }
    setFiles(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setStatus("");
    if (!text.trim() && !files.length && !documents.length) {
      setError("Écrivez un message ou joignez au moins un fichier.");
      return;
    }
    if (files.length + documents.length > maxFilesPerContext) {
      setError(`${maxFilesPerContext} fichiers au plus par message.`);
      return;
    }
    clientKey.current ??= crypto.randomUUID();
    const attachmentIds: string[] = [];
    try {
      for (const [index, file] of files.entries()) {
        let draftId = uploaded.current.get(file);
        if (!draftId) {
          setBusy(`Envoi de ${file.name} (${index + 1}/${files.length})…`);
          draftId = await uploadFile(file, { context: "thread", interestId });
          uploaded.current.set(file, draftId);
        }
        attachmentIds.push(draftId);
      }
      setBusy("Envoi du message…");
      const result = await sendThreadMessageAction({
        interestId, retour, text, attachmentIds, projectDocumentIds: documents, clientKey: clientKey.current,
      });
      if (!result.ok) {
        setError(result.error);
        if (result.closed) setClosed(true);
        return;
      }
      uploaded.current.clear();
      clientKey.current = null;
      setText("");
      setFiles([]);
      setDocuments([]);
      setStatus("Message envoyé");
      router.refresh();
    } catch (failure) {
      setError(`Le message n’a pas été envoyé. ${errorText(failure)}`);
    } finally {
      setBusy("");
    }
  }

  const sharing = files.length > 0 || documents.length > 0;
  return (
    <form aria-label="Écrire un message" className="mt-6 space-y-5 rounded-lg border border-line-2 bg-surface p-5 sm:p-8" noValidate onSubmit={submit}>
      {error && <p className="rounded-md bg-danger-100 p-3 text-sm text-danger" role="alert">{error}</p>}
      {status && <p className="web-tag ok" role="status">{status}</p>}
      {busy && <p className="text-sm text-ink-2" role="status">{busy}</p>}
      <div className="grid gap-1.5">
        <label className="font-semibold text-ink" htmlFor={id}>Votre message</label>
        <small className="text-ink-3" id={`${id}-aide`}>Facultatif si vous joignez un fichier.</small>
        <textarea aria-describedby={`${id}-aide`} className="min-h-28 rounded-md border border-line-2 bg-white p-3" disabled={closed} id={id}
          maxLength={2000} name="message" onChange={(event) => setText(event.target.value)} value={text} />
      </div>
      <FilePicker disabled={Boolean(busy) || closed} files={files} label="Joindre des fichiers"
        max={maxFilesPerContext - documents.length} onChange={changeFiles} />
      {projectDocuments.length > 0 && (
        <fieldset className="grid gap-1">
          <legend className="font-semibold text-ink">Joindre un document de votre projet</legend>
          <small className="text-ink-3">Seuls les documents cochés sont envoyés dans cet échange ; les autres restent privés.</small>
          {projectDocuments.map((document) => (
            <label className="flex min-h-11 items-center gap-2" key={document.id}>
              <input checked={documents.includes(document.id)} className="size-5 shrink-0" disabled={Boolean(busy) || closed}
                onChange={(event) => setDocuments(event.target.checked
                  ? [...documents, document.id] : documents.filter((other) => other !== document.id))}
                type="checkbox" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{document.name}</span>
              <span className="shrink-0 text-sm text-ink-2">{formatSize(document.size)}</span>
            </label>
          ))}
        </fieldset>
      )}
      {sharing && (
        <p className="text-sm text-ink-2">
          {sensitiveWarning}{documents.length > 0 && " Un document de projet peut révéler votre identité."}
        </p>
      )}
      <button className="min-h-11 rounded-full bg-forest px-5 font-semibold text-white disabled:opacity-60" disabled={Boolean(busy) || closed} type="submit">
        Envoyer
      </button>
    </form>
  );
}
