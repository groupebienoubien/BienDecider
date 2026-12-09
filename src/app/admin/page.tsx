import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { isAdminEmail } from "@/lib/admin/access";
import { loadMonitoring, retentionDays, type MonitoringFilters } from "@/lib/admin/monitoring";
import { currentAccount } from "@/lib/auth/current";
import { getPrisma } from "@/lib/prisma";
import { getSiteVisitor } from "@/lib/site/visitor";

export const metadata: Metadata = { title: "Administration · BienDecider", robots: { index: false, follow: false } };

const panel = "mt-6 space-y-3 overflow-x-auto rounded-lg border border-line-2 bg-surface p-5 sm:p-6";
const heading = "font-serif text-xl font-semibold text-forest";
const table = "w-full min-w-max border-collapse text-left text-sm [&_td]:border-t [&_td]:border-line-2 [&_td]:px-2 [&_td]:py-1.5 [&_th]:px-2 [&_th]:py-1.5 [&_th]:font-semibold";
const input = "min-h-11 min-w-0 rounded-md border border-line-2 bg-white px-3";
const dateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });
const integer = new Intl.NumberFormat("fr-FR");
const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 4 });
const roles: Record<string, string> = { entrepreneur: "Entrepreneur", developer: "Développeur" };
const maturities: Record<string, string> = { exploration: "Exploration", need_clarified: "Besoin clarifié", ready_to_share: "Prêt à partager" };
const statuses: Record<string, string> = {
  processed: "Traité", ok: "Réussi", none: "Sans appel", invalid_output: "Sortie invalide", timeout: "Délai dépassé",
  provider: "Erreur fournisseur", guardrails: "Garde-fous", turn_limit: "Limite de tours", configuration: "Configuration", error: "Erreur interne",
};
const uuid = /^[0-9a-f-]{36}$/i;

const cost = (value: number | null) => value === null ? "—" : euros.format(value);
const label = (value: string) => statuses[value] ?? value;

function filtersOf(params: Record<string, string | string[] | undefined>): MonitoringFilters {
  const days = params.periode === "1" ? 1 : params.periode === "30" ? 30 : 7;
  const userId = typeof params.compte === "string" && uuid.test(params.compte) ? params.compte : undefined;
  const projectId = typeof params.projet === "string" && uuid.test(params.projet) ? params.projet : undefined;
  return { days, userId, projectId };
}

function href(filters: MonitoringFilters, change: Partial<MonitoringFilters>) {
  const next = { ...filters, ...change };
  const query = new URLSearchParams({ periode: String(next.days) });
  if (next.userId) query.set("compte", next.userId);
  if (next.projectId) query.set("projet", next.projectId);
  return `/admin?${query}`;
}

function Stat({ name, value }: { name: string; value: React.ReactNode }) {
  return (
    <div className="rounded-md border border-line-2 bg-white px-3 py-2">
      <dt className="text-sm">{name}</dt>
      <dd className="text-lg font-semibold text-forest">{value}</dd>
    </div>
  );
}

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const account = await currentAccount();
  // Same answer as a missing page for anyone else, signed in or not.
  if (!account || !isAdminEmail(account.user.email)) notFound();
  const filters = filtersOf(await searchParams);
  const [visitor, data] = await Promise.all([getSiteVisitor(), loadMonitoring(getPrisma(), filters)]);
  const users = new Map(data.users.map((user) => [user.id, user]));
  const userName = (id: string | null) => {
    if (!id) return "Compte supprimé";
    const user = users.get(id);
    return user ? `${user.name} (${user.email})` : `Compte ${id.slice(0, 8)}`;
  };
  const owner = (key: string) => key.startsWith("user:") ? userName(key.slice(5))
    : key.startsWith("guest:") ? `Invité ${key.slice(6)}` : "Compte supprimé";
  const project = (id: string | null) => !id ? "—" : data.projects.has(id)
    ? data.projects.get(id) || `Projet sans titre ${id.slice(0, 8)}` : `Projet supprimé ${id.slice(0, 8)}`;
  const { usage } = data;
  const health = usage.health;

  return (
    <>
      <SiteHeader visitor={visitor} />
      <main className="web-home max-w-6xl py-10 sm:py-16" id="contenu" tabIndex={-1}>
        <p className="web-eyebrow">Administration</p>
        <h1 className="web-hero-title">Monitoring</h1>
        <p className="mt-3">Depuis le {dateTime.format(data.since)}. Journaux conservés {retentionDays} jours, sans contenu de conversation ni mot de passe.</p>

        <form className={`${panel} flex flex-wrap items-end gap-3`} method="get" aria-label="Filtres">
          <label className="grid gap-1">Période
            <select className={input} name="periode" defaultValue={String(filters.days)}>
              <option value="1">24 heures</option>
              <option value="7">7 jours</option>
              <option value="30">30 jours</option>
            </select>
          </label>
          <label className="grid gap-1">Compte
            <select className={input} name="compte" defaultValue={filters.userId ?? ""}>
              <option value="">Tous</option>
              {data.users.map((user) => <option key={user.id} value={user.id}>{user.name} ({user.email})</option>)}
            </select>
          </label>
          {filters.projectId && <input type="hidden" name="projet" value={filters.projectId} />}
          <button className="min-h-11 rounded-md bg-forest px-4 font-semibold text-white" type="submit">Filtrer</button>
          {(filters.userId || filters.projectId) && (
            <Link className="inline-flex min-h-11 items-center text-forest underline" href={href(filters, { userId: undefined, projectId: undefined })}>
              Retirer les filtres{filters.projectId ? ` (projet : ${project(filters.projectId)})` : ""}
            </Link>
          )}
        </form>

        {data.alertDays.length > 0 && (
          <p className="mt-6 rounded-md border border-danger p-3 text-danger" role="alert">
            Coût quotidien au-dessus du seuil de {cost(data.alert)} : {data.alertDays.join(", ")}.
          </p>
        )}

        <section className={panel} aria-labelledby="tokens">
          <h2 className={heading} id="tokens">Consommation de tokens</h2>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <Stat name="Appels LLM" value={integer.format(usage.total.calls)} />
            <Stat name="Tours" value={integer.format(usage.total.turns)} />
            <Stat name="Tokens d’entrée" value={integer.format(usage.total.inputTokens)} />
            <Stat name="Tokens de sortie" value={integer.format(usage.total.outputTokens)} />
            <Stat name="Coût estimé" value={data.pricingConfigured ? cost(usage.total.cost) : "Tarif non configuré"} />
          </dl>
          <h3 className="font-semibold">Par jour</h3>
          <table className={table}>
            <thead><tr><th>Jour</th><th>Appels</th><th>Tours</th><th>Entrée</th><th>Sortie</th><th>Coût</th></tr></thead>
            <tbody>{usage.byDay.map((row) => (
              <tr key={row.key}><td>{row.key}</td><td>{row.calls}</td><td>{row.turns}</td>
                <td>{integer.format(row.inputTokens)}</td><td>{integer.format(row.outputTokens)}</td><td>{cost(row.cost)}</td></tr>
            ))}</tbody>
          </table>
          <h3 className="font-semibold">Par compte</h3>
          <table className={table}>
            <thead><tr><th>Qui</th><th>Appels</th><th>Tours</th><th>Entrée</th><th>Sortie</th><th>Coût</th></tr></thead>
            <tbody>{usage.byOwner.map((row) => (
              <tr key={row.key}>
                <td>{row.key.startsWith("user:")
                  ? <Link className="text-forest underline" href={href(filters, { userId: row.key.slice(5) })}>{owner(row.key)}</Link>
                  : owner(row.key)}</td>
                <td>{row.calls}</td><td>{row.turns}</td><td>{integer.format(row.inputTokens)}</td>
                <td>{integer.format(row.outputTokens)}</td><td>{cost(row.cost)}</td>
              </tr>
            ))}</tbody>
          </table>
          <h3 className="font-semibold">Par projet</h3>
          <table className={table}>
            <thead><tr><th>Projet</th><th>Appels</th><th>Tours</th><th>Entrée</th><th>Sortie</th><th>Coût</th></tr></thead>
            <tbody>{usage.byProject.map((row) => (
              <tr key={row.key}>
                <td>{row.key ? <Link className="text-forest underline" href={href(filters, { projectId: row.key })}>{project(row.key)}</Link> : "—"}</td>
                <td>{row.calls}</td><td>{row.turns}</td><td>{integer.format(row.inputTokens)}</td>
                <td>{integer.format(row.outputTokens)}</td><td>{cost(row.cost)}</td>
              </tr>
            ))}</tbody>
          </table>
          <h3 className="font-semibold">Derniers appels</h3>
          <table className={table}>
            <thead><tr><th>Quand</th><th>Qui</th><th>Projet</th><th>Canal</th><th>Moteur</th><th>Modèle</th><th>Entrée</th><th>Sortie</th><th>Durée</th><th>Appel</th><th>Tour</th></tr></thead>
            <tbody>{data.recentCalls.map((row) => (
              <tr key={row.id}>
                <td>{dateTime.format(row.createdAt)}</td>
                <td>{row.userId ? userName(row.userId) : row.guestId ? `Invité ${row.guestId}` : "Compte supprimé"}</td>
                <td>{project(row.projectId)}</td><td>{row.channel === "web" ? "Web" : "WhatsApp"}</td>
                <td>{row.engine === "llm" ? "LLM" : "Règles"}</td><td>{row.model ?? "—"}</td>
                <td>{integer.format(row.inputTokens)}</td><td>{integer.format(row.outputTokens)}</td>
                <td>{(row.latencyMs / 1000).toFixed(1)} s</td><td>{label(row.callStatus)}</td><td>{label(row.turnStatus)}</td>
              </tr>
            ))}</tbody>
          </table>
        </section>

        <section className={panel} aria-labelledby="sante">
          <h2 className={heading} id="sante">Santé du compagnon</h2>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <Stat name="Tours LLM / règles" value={`${health.llmTurns} / ${health.rulesTurns}`} />
            <Stat name="Tours en échec" value={`${health.failedTurns}${health.turns ? ` (${Math.round((health.failedTurns / health.turns) * 100)} %)` : ""}`} />
            <Stat name="Tours avec relance" value={health.retriedTurns} />
            <Stat name="Latence médiane" value={health.latencyP50 === null ? "—" : `${(health.latencyP50 / 1000).toFixed(1)} s`} />
            <Stat name="Latence p95" value={health.latencyP95 === null ? "—" : `${(health.latencyP95 / 1000).toFixed(1)} s`} />
          </dl>
          <p>Échecs de tour : {Object.entries(health.turnErrors).map(([code, count]) => `${label(code)} ${count}`).join(" · ") || "aucun"}</p>
          <p>Appels non réussis : {Object.entries(health.callErrors).map(([code, count]) => `${label(code)} ${count}`).join(" · ") || "aucun"}</p>
        </section>

        <section className={panel} aria-labelledby="connexions">
          <h2 className={heading} id="connexions">Connexions</h2>
          <table className={table}>
            <thead><tr><th>Jour</th><th>Connexions</th><th>Utilisateurs distincts</th><th>Échecs</th></tr></thead>
            <tbody>{data.logins.byDay.map((row) => (
              <tr key={row.day}><td>{row.day}</td><td>{row.logins}</td><td>{row.users}</td><td>{row.failures}</td></tr>
            ))}</tbody>
          </table>
          <h3 className="font-semibold">Dernières connexions</h3>
          <table className={table}>
            <thead><tr><th>Quand</th><th>Qui</th><th>Appareil</th></tr></thead>
            <tbody>{data.logins.recent.map((row, index) => (
              <tr key={`${row.createdAt.toISOString()}-${index}`}>
                <td>{dateTime.format(row.createdAt)}</td><td>{userName(row.userId)}</td><td>{row.device ?? "—"}</td>
              </tr>
            ))}</tbody>
          </table>
          <h3 className="font-semibold">Comptes</h3>
          <table className={table}>
            <thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Inscription</th><th>Dernière activité</th></tr></thead>
            <tbody>{data.users.map((user) => (
              <tr key={user.id}>
                <td><Link className="text-forest underline" href={href(filters, { userId: user.id })}>{user.name}</Link></td>
                <td>{user.email}</td><td>{roles[user.role] ?? user.role}</td><td>{dateTime.format(user.createdAt)}</td>
                <td>{user.lastActivity ? dateTime.format(user.lastActivity) : "—"}</td>
              </tr>
            ))}</tbody>
          </table>
        </section>

        <section className={panel} aria-labelledby="activite">
          <h2 className={heading} id="activite">Activité produit</h2>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat name="Inscriptions entrepreneurs" value={data.activity.newUsers.entrepreneur ?? 0} />
            <Stat name="Inscriptions développeurs" value={data.activity.newUsers.developer ?? 0} />
            <Stat name="Projets créés" value={data.activity.newProjects} />
            <Stat name="Publications" value={`${data.activity.publications} (en ligne : ${data.activity.published})`} />
            <Stat name="Intérêts manifestés" value={data.activity.interests} />
            <Stat name="Échanges acceptés" value={data.activity.accepted} />
            <Stat name="Développeurs retenus (total)" value={data.activity.selected} />
          </dl>
          <p>Maturité de tous les projets : {Object.entries(maturities).map(([key, name]) => `${name} ${data.activity.maturity[key] ?? 0}`).join(" · ")}</p>
        </section>

        <section className={panel} aria-labelledby="securite">
          <h2 className={heading} id="securite">Sécurité</h2>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Stat name="Échecs de connexion" value={data.security.failures} />
            <Stat name="Accès bloqués en ce moment" value={data.security.blocked} />
            <Stat name="Demandes de réinitialisation" value={data.security.resets} />
          </dl>
        </section>

        <section className={panel} aria-labelledby="dossiers">
          <h2 className={heading} id="dossiers">Dossiers développeurs et pièces jointes</h2>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat name="Dossiers en attente de revue" value={data.dossiers.pending} />
            <Stat name="Plus ancien en attente" value={data.dossiers.oldest ? dateTime.format(data.dossiers.oldest) : "—"} />
            <Stat name="Pièces déposées" value={`${data.attachments.count} (${(data.attachments.bytes / 1_048_576).toFixed(1)} Mo)`} />
            <Stat name="Dépôts inachevés (> 1 h)" value={data.attachments.stuck} />
          </dl>
        </section>

        <section className={panel} aria-labelledby="exploitation">
          <h2 className={heading} id="exploitation">Exploitation</h2>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat name="Dernière purge planifiée" value={data.operations.lastPurge ? dateTime.format(data.operations.lastPurge) : "Jamais"} />
            <Stat name="Environnement" value={data.operations.environment} />
            <Stat name="Version déployée" value={data.operations.commit ?? "—"} />
            <Stat name="Moteur des nouveaux projets" value={data.operations.engine === "llm" ? `LLM · ${data.operations.model}` : "Règles"} />
          </dl>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
