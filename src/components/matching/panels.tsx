import Link from "next/link";
import type { InterestStatus } from "@/lib/matching/transitions";
import { ExpressForm } from "./forms";

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" });

export function formatDate(date: Date) {
  return <time dateTime={date.toISOString()}>{dateFormat.format(date)}</time>;
}

export function statusLabel(state: { status: InterestStatus; selected: boolean }, viewer: "owner" | "developer") {
  if (state.selected) return viewer === "owner" ? "Retenu" : "Retenu pour ce projet";
  return {
    owner: { pending: "En attente", accepted: "Échange accepté", declined: "Décliné" },
    developer: { pending: "En attente de réponse", accepted: "Échange ouvert", declined: "Pas de suite" },
  }[viewer][state.status];
}

export const declinedNotice = "Le porteur a choisi de ne pas donner suite.";

export function StatusTag({ state, viewer }: { state: { status: InterestStatus; selected: boolean }; viewer: "owner" | "developer" }) {
  const tone = state.status === "declined" ? "neutral" : state.status === "accepted" ? "ok" : "";
  return <span className={`web-tag ${tone}`}>{statusLabel(state, viewer)}</span>;
}

const panel = "rounded-lg border border-line-2 bg-surface p-5";

export function ExpressPanel({ visitorKind, target, retour, interest, withdrawn }: {
  visitorKind: "guest" | "entrepreneur" | "developer";
  target: { publicationId: string } | { token: string };
  retour: string;
  interest: { id: string; status: InterestStatus; selected: boolean } | null;
  withdrawn: boolean;
}) {
  if (interest) {
    return (
      <section aria-label="Votre manifestation" className={panel}>
        <h2 className="font-serif text-xl text-forest">Vous vous êtes manifesté</h2>
        <p className="mt-3"><StatusTag state={interest} viewer="developer" /></p>
        <Link className="mt-4 inline-flex min-h-11 items-center font-semibold text-forest underline" href={`/developpeurs/echanges/${interest.id}`}>
          Voir l’échange
        </Link>
      </section>
    );
  }
  if (withdrawn) {
    return <section aria-label="Se manifester" className={panel}><p>Le porteur a retiré cette fiche : il n’est plus possible de se manifester.</p></section>;
  }
  if (visitorKind === "entrepreneur") {
    return <section aria-label="Se manifester" className={panel}><p>Se manifester n’est pas disponible avec ce compte entrepreneur.</p></section>;
  }
  if (visitorKind === "guest") {
    const query = new URLSearchParams({ retour });
    return (
      <section aria-label="Se manifester" className={panel}>
        <h2 className="font-serif text-xl text-forest">Ce projet vous intéresse ?</h2>
        <p className="mt-2">Un compte développeur gratuit est nécessaire pour vous manifester. Vous reviendrez ensuite sur cette fiche.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link className="inline-flex min-h-11 items-center rounded-full bg-forest px-5 font-semibold text-white"
            href={`/inscription?role=developpeur&${query}`}>Créer un compte développeur</Link>
          <Link className="inline-flex min-h-11 items-center text-forest underline" href={`/connexion?${query}`}>J’ai déjà un compte</Link>
        </div>
      </section>
    );
  }
  return (
    <section aria-label="Se manifester">
      <h2 className="font-serif text-xl text-forest">Se manifester</h2>
      <p className="mt-2 text-sm text-ink-2">Votre profil public sera visible du porteur, qui décidera d’ouvrir un échange ou non.</p>
      <ExpressForm retour={retour} target={target} />
    </section>
  );
}

export function ThreadMessages({ messages, viewer, otherLabel }: {
  messages: { id: string; author: "owner" | "developer"; text: string; createdAt: Date }[];
  viewer: "owner" | "developer";
  otherLabel: string;
}) {
  if (!messages.length) return <p className="mt-4 text-ink-2">Aucun message pour l’instant. Écrivez le premier.</p>;
  return (
    <ol aria-label="Messages" className="mt-4 grid gap-3">
      {messages.map((message) => {
        const mine = message.author === viewer;
        return (
          <li className={`rounded-lg border border-line-2 p-4 ${mine ? "ml-6 bg-forest-50" : "mr-6 bg-surface"}`} key={message.id}>
            <p className="text-sm text-ink-2"><b>{mine ? "Vous" : otherLabel}</b> · {formatDate(message.createdAt)}</p>
            <p className="mt-1 whitespace-pre-wrap break-words">{message.text}</p>
          </li>
        );
      })}
    </ol>
  );
}

export function DeclarativeProfile({ developer }: {
  developer: {
    name: string; headline: string | null; skills: string[]; location: string | null;
    experience: string | null; availability: string | null; approach: string | null;
  };
}) {
  const rows: [string, string | null][] = [
    ["Localisation", developer.location],
    ["Expérience", developer.experience],
    ["Disponibilité", developer.availability],
    ["Façon de travailler", developer.approach],
  ];
  return (
    <section aria-label="Profil du développeur" className={panel}>
      <p className="web-tag neutral">Profil déclaratif, non vérifié</p>
      <h2 className="mt-3 font-serif text-xl text-forest [overflow-wrap:anywhere]">{developer.name}</h2>
      {developer.headline && <p className="mt-1">{developer.headline}</p>}
      {developer.skills.length > 0 && (
        <ul aria-label="Compétences" className="mt-3 flex flex-wrap gap-2">
          {developer.skills.map((skill) => <li className="web-tag neutral" key={skill}>{skill}</li>)}
        </ul>
      )}
      <dl className="mt-4 grid gap-2">
        {rows.filter(([, value]) => value).map(([label, value]) => (
          <div key={label}><dt className="font-semibold">{label}</dt><dd className="break-words">{value}</dd></div>
        ))}
      </dl>
    </section>
  );
}
