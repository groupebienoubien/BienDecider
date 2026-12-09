export const developerDossierPath = "/compte/dossier-developpeur";

export const developerCommitments = {
  practice: "Je confirme être autorisé à exercer les prestations proposées dans mon cadre professionnel.",
  invoicing: "Je m’engage à établir les documents contractuels et factures requis pour mes prestations.",
  confidentiality: "Je m’engage à respecter la confidentialité et les règles de protection des données personnelles.",
  intellectual_property: "Je comprends que les droits de propriété intellectuelle, les livrables et les conditions de leur transfert doivent être définis avec le client.",
  intermediary: "Je comprends que BienDecider intervient comme intermédiaire et ne garantit ni l’obtention ni l’exécution d’une mission.",
} as const;

export type DeveloperPolicy = { terms: string; commitments: string };
type DeveloperCommitment = keyof typeof developerCommitments;

export function developerPolicy(env = process.env): DeveloperPolicy | null {
  const terms = env.DEVELOPER_TERMS_VERSION?.trim();
  const commitments = env.DEVELOPER_COMMITMENTS_VERSION?.trim();
  return env.DEVELOPER_ONBOARDING_ENABLED === "1" && terms && commitments ? { terms, commitments } : null;
}

export function requiredDeveloperAcceptances(policy: DeveloperPolicy): { document: "terms" | DeveloperCommitment; version: string }[] {
  return [
    { document: "terms", version: policy.terms },
    ...(Object.keys(developerCommitments) as DeveloperCommitment[]).map((document) => ({ document, version: policy.commitments })),
  ];
}

export type DeveloperEligibility = "eligible" | "incomplete" | "unavailable";
