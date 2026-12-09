import type { PrismaClient } from "@prisma/client";
import { requiredDeveloperAcceptances } from "../../src/lib/auth/developer-policy.ts";

export const testDeveloperPolicy = { terms: "cgu-recette", commitments: "engagements-recette" };
export const developerTestEnv = {
  DEVELOPER_ONBOARDING_ENABLED: "1",
  DEVELOPER_TERMS_VERSION: testDeveloperPolicy.terms,
  DEVELOPER_COMMITMENTS_VERSION: testDeveloperPolicy.commitments,
};

export async function seedApprovedDeveloper(db: PrismaClient, userId: string) {
  const at = new Date();
  await db.user.update({
    where: { id: userId },
    data: { headline: "Profil développeur fictif", skills: ["TypeScript"], developerDossier: { create: {
      state: "approved", country: "France", professionalStatus: "independent", businessIdentifier: "00000000000000",
      businessName: "Activité fictive", legalForm: "EI", emailConfirmedAt: at, submittedAt: at,
      acceptances: { create: requiredDeveloperAcceptances(testDeveloperPolicy) },
    } } },
  });
}
