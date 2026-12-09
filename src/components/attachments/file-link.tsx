import { formatSize } from "@/lib/attachments/rules";

export const sensitiveWarning =
  "Un fichier et son nom peuvent contenir des coordonnées ou des informations confidentielles. Ils ne sont ni anonymisés ni contrôlés : vérifiez-les avant de les partager.";
export const deletionLimit = "La suppression empêche les nouveaux téléchargements, mais ne peut pas effacer une copie déjà téléchargée.";

export function FileLink({ file }: { file: { id: string; name: string; size: number } }) {
  return (
    <a className="inline-flex min-h-11 min-w-0 items-center gap-2 text-forest underline [overflow-wrap:anywhere]"
      download={file.name} href={`/api/fichiers/${file.id}`}>
      <span className="min-w-0">{file.name}</span>
      <span className="shrink-0 text-sm text-ink-2">({formatSize(file.size)})</span>
      <span className="sr-only">, télécharger</span>
    </a>
  );
}
