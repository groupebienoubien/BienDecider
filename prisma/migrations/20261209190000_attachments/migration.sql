-- CreateEnum
CREATE TYPE "AttachmentContext" AS ENUM ('project', 'profile', 'thread');

-- CreateEnum
CREATE TYPE "AttachmentStatus" AS ENUM ('uploading', 'ready', 'deleted');

-- AlterTable
ALTER TABLE "ThreadMessage" ADD COLUMN     "clientKey" TEXT;

-- CreateTable
CREATE TABLE "Attachment" (
    "id" TEXT NOT NULL,
    "context" "AttachmentContext" NOT NULL,
    "status" "AttachmentStatus" NOT NULL DEFAULT 'uploading',
    "projectId" TEXT,
    "userId" TEXT,
    "interestId" TEXT,
    "author" "ThreadAuthor",
    "threadMessageId" TEXT,
    "sourceId" TEXT,
    "name" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readyAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Attachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttachmentChunk" (
    "attachmentId" TEXT NOT NULL,
    "index" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "AttachmentChunk_pkey" PRIMARY KEY ("attachmentId","index")
);

-- CreateIndex
CREATE INDEX "Attachment_projectId_idx" ON "Attachment"("projectId");

-- CreateIndex
CREATE INDEX "Attachment_userId_idx" ON "Attachment"("userId");

-- CreateIndex
CREATE INDEX "Attachment_interestId_threadMessageId_idx" ON "Attachment"("interestId", "threadMessageId");

-- CreateIndex
CREATE INDEX "Attachment_threadMessageId_idx" ON "Attachment"("threadMessageId");

-- CreateIndex
CREATE INDEX "Attachment_sourceId_idx" ON "Attachment"("sourceId");

-- CreateIndex
CREATE INDEX "Attachment_status_createdAt_idx" ON "Attachment"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ThreadMessage_interestId_clientKey_key" ON "ThreadMessage"("interestId", "clientKey");

-- AddForeignKey
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_interestId_fkey" FOREIGN KEY ("interestId") REFERENCES "Interest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_threadMessageId_fkey" FOREIGN KEY ("threadMessageId") REFERENCES "ThreadMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttachmentChunk" ADD CONSTRAINT "AttachmentChunk_attachmentId_fkey" FOREIGN KEY ("attachmentId") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Exactly one context per attachment (009).
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_context_check" CHECK (
  ("context" = 'project' AND "projectId" IS NOT NULL AND "userId" IS NULL AND "interestId" IS NULL AND "author" IS NULL AND "threadMessageId" IS NULL)
  OR ("context" = 'profile' AND "userId" IS NOT NULL AND "projectId" IS NULL AND "interestId" IS NULL AND "author" IS NULL AND "threadMessageId" IS NULL)
  OR ("context" = 'thread' AND "interestId" IS NOT NULL AND "author" IS NOT NULL AND "projectId" IS NULL AND "userId" IS NULL)
);
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_size_check" CHECK ("size" > 0 AND "size" <= 10000000);
