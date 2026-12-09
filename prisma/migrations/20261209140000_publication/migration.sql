-- AlterEnum
ALTER TYPE "ConsentType" ADD VALUE 'publication';

-- CreateEnum
CREATE TYPE "PublicationVisibility" AS ENUM ('link', 'public');

-- CreateEnum
CREATE TYPE "PublicationStatus" AS ENUM ('published', 'withdrawn');

-- AlterTable
ALTER TABLE "Consent"
  ADD COLUMN "projectId" TEXT,
  ADD COLUMN "publicationVisibility" "PublicationVisibility",
  ADD COLUMN "publicationVersion" INTEGER;

-- CreateTable
CREATE TABLE "Publication" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "visibility" "PublicationVisibility" NOT NULL,
    "status" "PublicationStatus" NOT NULL DEFAULT 'published',
    "shareToken" TEXT,
    "currentNumber" INTEGER NOT NULL,
    "firstPublishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Publication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PublicationVersion" (
    "publicationId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "projectVersion" INTEGER NOT NULL,
    "brief" JSONB NOT NULL,
    "consentId" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PublicationVersion_pkey" PRIMARY KEY ("publicationId","number")
);

-- CreateIndex
CREATE UNIQUE INDEX "Publication_projectId_key" ON "Publication"("projectId");
CREATE UNIQUE INDEX "Publication_shareToken_key" ON "Publication"("shareToken");
CREATE UNIQUE INDEX "PublicationVersion_consentId_key" ON "PublicationVersion"("consentId");
CREATE INDEX "Consent_projectId_type_recordedAt_idx" ON "Consent"("projectId", "type", "recordedAt");

-- AddForeignKey
ALTER TABLE "Consent" ADD CONSTRAINT "Consent_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Publication" ADD CONSTRAINT "Publication_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PublicationVersion" ADD CONSTRAINT "PublicationVersion_publicationId_fkey"
  FOREIGN KEY ("publicationId") REFERENCES "Publication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PublicationVersion" ADD CONSTRAINT "PublicationVersion_consentId_fkey"
  FOREIGN KEY ("consentId") REFERENCES "Consent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
