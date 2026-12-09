CREATE TYPE "DeveloperDossierState" AS ENUM ('draft', 'pending', 'approved', 'needs_changes', 'restricted');
CREATE TYPE "DeveloperProfessionalStatus" AS ENUM ('none', 'independent', 'company', 'foreign');
CREATE TYPE "DeveloperInsurance" AS ENUM ('yes', 'no', 'pending');

CREATE TABLE "DeveloperDossier" (
    "userId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "state" "DeveloperDossierState" NOT NULL DEFAULT 'draft',
    "country" TEXT NOT NULL DEFAULT '',
    "professionalStatus" "DeveloperProfessionalStatus" NOT NULL DEFAULT 'none',
    "businessIdentifier" TEXT,
    "businessName" TEXT,
    "legalForm" TEXT,
    "representsCompany" BOOLEAN NOT NULL DEFAULT false,
    "employmentCompatible" BOOLEAN,
    "insurance" "DeveloperInsurance",
    "emailConfirmedAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeveloperDossier_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE "DeveloperAcceptance" (
    "userId" TEXT NOT NULL,
    "document" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeveloperAcceptance_pkey" PRIMARY KEY ("userId", "document", "version")
);

CREATE TABLE "DeveloperEmailChallenge" (
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "requestedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeveloperEmailChallenge_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE "DeveloperReview" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reviewerId" TEXT,
    "revision" INTEGER NOT NULL,
    "decision" "DeveloperDossierState" NOT NULL,
    "reason" TEXT NOT NULL,
    "source" TEXT,
    "reference" TEXT,
    "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeveloperReview_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DeveloperEmailChallenge_tokenHash_key" ON "DeveloperEmailChallenge"("tokenHash");
CREATE INDEX "DeveloperReview_userId_reviewedAt_idx" ON "DeveloperReview"("userId", "reviewedAt");

ALTER TABLE "DeveloperDossier" ADD CONSTRAINT "DeveloperDossier_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeveloperAcceptance" ADD CONSTRAINT "DeveloperAcceptance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "DeveloperDossier"("userId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeveloperEmailChallenge" ADD CONSTRAINT "DeveloperEmailChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "DeveloperDossier"("userId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeveloperReview" ADD CONSTRAINT "DeveloperReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "DeveloperDossier"("userId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeveloperReview" ADD CONSTRAINT "DeveloperReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
