"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { deleteFile, errorText, uploadFile, type UploadTarget } from "@/lib/attachments/client";
import { acceptAttribute, formatsLabel, formatSize, maxFilesPerContext } from "@/lib/attachments/rules";
import { deletionLimit, FileLink, sensitiveWarning } from "./file-link";

export type DocumentItem = { id: string; name: string; size: number; sharedCopies?: number };

export function FilePicker({ files, onChange, disabled, label = "Choisir des fichiers", max = maxFilesPerContext }: {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
  label?: string;
  max?: number;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="grid gap-2">
      <label className="font-semibold text-ink" htmlFor={id}>{label}</label>
      <small className="text-ink-3" id={`${id}-aide`}>{formatsLabel} ; 10 Mo maximum par fichier, {max} fichiers au plus.</small>
      <input
        accept={acceptAttribute}
        aria-describedby={`${id}-aide`}
        className="min-h-11 max-w-full text-sm file:mr-3 file:min-h-11 file:rounded-full file:border file:border-line-2 file:bg-surface file:px-4 file:font-semibold file:text-forest"
        disabled={disabled}
        id={id}
        multiple
        onChange={(event) => {
          const added = Array.from(event.target.files ?? []);
          onChange([...files, ...added].slice(0, max));
          if (input.current) input.current.value = "";
        }}
        ref={input}
        type="file"
      />
      {files.length > 0 && (
        <ul aria-label="Fichiers sélectionnés, pas encore envoyés" className="grid gap-1">
          {files.map((file, index) => (
            <li className="flex min-w-0 flex-wrap items-center gap-2 rounded-md border border-line-2 bg-white px-3 py-1" key={`${file.name}-${index}`}>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{file.name}</span>
              <span className="text-sm text-ink-2">{formatSize(file.size)}</span>
              <button aria-label={`Retirer ${file.name} de la sélection`} className="min-h-11 text-sm text-danger underline" disabled={disabled}
                onClick={() => onChange(files.filter((_, other) => other !== index))} type="button">
                Retirer
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function DocumentManager({ scope, title, intro, compact = false }: {
  scope: { context: "project"; projectId: string } | { context: "profile" };
  title: string;
  intro: string;
  compact?: boolean;
}) {
  const listUrl = scope.context === "project" ? `/api/fichiers?contexte=projet&projet=${scope.projectId}` : "/api/fichiers?contexte=profil";
  const [documents, setDocuments] = useState<DocumentItem[] | null>(null);
  const [selected, setSelected] = useState<File[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const confirmId = useId();

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(listUrl, { cache: "no-store" });
      const body = await response.json() as { documents?: DocumentItem[] };
      if (!response.ok || !body.documents) throw new Error("list");
      setDocuments(body.documents);
    } catch {
      setErrors(["Impossible d’afficher les documents. Réessayez plus tard."]);
    }
  }, [listUrl]);

  useEffect(() => {
    let active = true;
    fetch(listUrl, { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json() as { documents?: DocumentItem[] };
        if (active) setDocuments(response.ok && body.documents ? body.documents : []);
      })
      .catch(() => { if (active) setErrors(["Impossible d’afficher les documents. Réessayez plus tard."]); });
    return () => { active = false; };
  }, [listUrl]);

  const remaining = maxFilesPerContext - (documents?.length ?? 0);

  async function add() {
    if (!selected.length) return;
    if (scope.context === "profile" && !confirmed) {
      setErrors(["Confirmez que ces documents seront accessibles aux entrepreneurs sollicités."]);
      return;
    }
    const target: UploadTarget = scope.context === "project" ? scope : { context: "profile", confirmShared: confirmed };
    const failed: string[] = [];
    const kept: File[] = [];
    let added = 0;
    setErrors([]);
    setStatus("");
    for (const [index, file] of selected.entries()) {
      setBusy(`Ajout de ${file.name} (${index + 1}/${selected.length})…`);
      try {
        await uploadFile(file, target, (ratio) => setBusy(`Ajout de ${file.name} (${index + 1}/${selected.length}) : ${Math.round(ratio * 100)} %`));
        added += 1;
      } catch (error) {
        failed.push(`${file.name} : ${errorText(error)}`);
        kept.push(file);
      }
    }
    setBusy("");
    setSelected(kept);
    setErrors(failed);
    if (added) setStatus(added === 1 ? "1 document ajouté." : `${added} documents ajoutés.`);
    if (!kept.length) setConfirmed(false);
    await refresh();
  }

  async function remove(document: DocumentItem) {
    setErrors([]);
    setStatus("");
    setBusy(`Suppression de ${document.name}…`);
    try {
      const result = await deleteFile(document.id);
      setStatus(result.sharedCopies
        ? `Document supprimé. ${result.sharedCopies} exemplaire(s) déjà envoyé(s) dans des échanges reste(nt) disponible(s) : supprimez-les depuis chaque échange.`
        : "Document supprimé.");
    } catch (error) {
      setErrors([`${document.name} : ${errorText(error)}`]);
    }
    setBusy("");
    await refresh();
  }

  return (
    <section aria-label={title} className={compact ? "mt-5 border-t border-line pt-4" : "mt-6 rounded-lg border border-line-2 bg-surface p-5 sm:p-8"}>
      {compact ? <h3 className="text-sm font-semibold">{title}</h3> : <h2 className="font-serif text-xl font-semibold text-forest">{title}</h2>}
      <p className="mt-2 text-sm text-ink-2">{intro}</p>
      <div aria-live="polite" className="mt-3 grid gap-2">
        {busy && <p className="text-sm text-ink-2" role="status">{busy}</p>}
        {status && <p className="web-tag ok" role="status">{status}</p>}
        {errors.map((error) => <p className="rounded-md bg-danger-100 p-3 text-sm text-danger [overflow-wrap:anywhere]" key={error} role="alert">{error}</p>)}
      </div>
      {documents === null ? <p className="mt-3 text-sm text-ink-2">Chargement des documents…</p> : documents.length === 0 ? (
        <p className="mt-3 text-sm text-ink-2">Aucun document pour l’instant.</p>
      ) : (
        <ul aria-label="Documents" className="mt-3 grid gap-2">
          {documents.map((document) => (
            <li className="grid gap-1 rounded-md border border-line-2 bg-white px-3 py-2" key={document.id}>
              <FileLink file={document} />
              {document.sharedCopies ? <p className="text-xs text-ink-2">Envoyé dans {document.sharedCopies} message(s) d’échange.</p> : null}
              <details>
                <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm text-danger">Supprimer</summary>
                <div className="mt-1 grid gap-2 rounded-md bg-danger-100 p-3 text-sm">
                  {document.sharedCopies ? (
                    <p>Les exemplaires déjà envoyés dans des échanges ne seront pas supprimés : vous pourrez les supprimer depuis chaque échange.</p>
                  ) : null}
                  <p>{deletionLimit}</p>
                  <button aria-label={`Confirmer la suppression de ${document.name}`} className="min-h-11 justify-self-start rounded-full bg-danger px-5 font-semibold text-white"
                    disabled={Boolean(busy)} onClick={() => remove(document)} type="button">
                    Confirmer la suppression
                  </button>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      {documents !== null && (remaining > 0 ? (
        <div className="mt-4 grid gap-3">
          <FilePicker disabled={Boolean(busy)} files={selected} label="Ajouter des documents" max={remaining} onChange={setSelected} />
          {selected.length > 0 && (
            <>
              <p className="text-sm text-ink-2">{sensitiveWarning}</p>
              {scope.context === "profile" && (
                <div className="flex items-start gap-2">
                  <input checked={confirmed} className="mt-1 size-5" id={confirmId} onChange={(event) => setConfirmed(event.target.checked)} type="checkbox" />
                  <label className="text-sm" htmlFor={confirmId}>
                    Je comprends que ces documents seront accessibles aux entrepreneurs auprès desquels je me suis manifesté ou me manifesterai.
                  </label>
                </div>
              )}
              <button className="min-h-11 justify-self-start rounded-full bg-forest px-5 font-semibold text-white disabled:opacity-60"
                disabled={Boolean(busy)} onClick={add} type="button">
                {busy ? "Ajout en cours…" : selected.length > 1 ? `Ajouter ${selected.length} documents` : "Ajouter le document"}
              </button>
            </>
          )}
        </div>
      ) : <p className="mt-4 text-sm text-ink-2">Limite de {maxFilesPerContext} documents atteinte : supprimez-en un pour en ajouter.</p>)}
    </section>
  );
}

export function ProjectDocuments({ projectId }: { projectId: string }) {
  return (
    <DocumentManager
      compact
      intro="Documents privés de votre projet : ils ne sont jamais publiés avec la fiche. Vous pouvez en joindre un à un échange accepté. Le compagnon ne les lit pas."
      scope={{ context: "project", projectId }}
      title="Documents du projet"
    />
  );
}