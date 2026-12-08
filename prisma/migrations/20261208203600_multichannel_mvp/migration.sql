BEGIN;

-- CreateEnum
CREATE TYPE "Channel" AS ENUM ('web', 'whatsapp');

-- CreateEnum
CREATE TYPE "ConversationStatus" AS ENUM ('active', 'abandoned', 'closed');

-- CreateEnum
CREATE TYPE "MessageRole" AS ENUM ('user', 'assistant', 'system');

-- CreateEnum
CREATE TYPE "ProjectMaturity" AS ENUM ('exploration', 'need_clarified', 'ready_to_share');

-- CreateEnum
CREATE TYPE "ChannelProvider" AS ENUM ('whatsapp');

-- CreateEnum
CREATE TYPE "ChannelIdentityStatus" AS ENUM ('unlinked', 'revoked');

-- CreateEnum
CREATE TYPE "ConsentType" AS ENUM ('whatsapp_session');

-- CreateEnum
CREATE TYPE "ConsentDecision" AS ENUM ('granted', 'refused', 'revoked');

-- CreateEnum
CREATE TYPE "InboundEventStatus" AS ENUM ('pending', 'processed', 'failed');

-- CreateTable
CREATE TABLE "AnonymousSession" (
    "id" TEXT NOT NULL,
    "secretHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "invalidatedAt" TIMESTAMP(3),
    "invalidationReason" TEXT,

    CONSTRAINT "AnonymousSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "anonymousSessionId" TEXT NOT NULL,
    "title" TEXT,
    "maturity" "ProjectMaturity" NOT NULL DEFAULT 'exploration',
    "category" TEXT,
    "version" INTEGER NOT NULL DEFAULT 0,
    "lastChannel" "Channel",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conversation" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "status" "ConversationStatus" NOT NULL DEFAULT 'active',
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConversationMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" "MessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "channel" "Channel" NOT NULL,
    "channelIdentityId" TEXT,
    "externalMessageId" TEXT,
    "idempotencyKey" TEXT,
    "requestFingerprint" TEXT,
    "coreResult" JSONB,
    "appliedVersion" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "receivedAt" TIMESTAMP(3),
    "processedAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),

    CONSTRAINT "ConversationMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChannelIdentity" (
    "id" TEXT NOT NULL,
    "provider" "ChannelProvider" NOT NULL,
    "externalIdHash" TEXT NOT NULL,
    "status" "ChannelIdentityStatus" NOT NULL DEFAULT 'unlinked',
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChannelIdentity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Consent" (
    "id" TEXT NOT NULL,
    "anonymousSessionId" TEXT,
    "channelIdentityId" TEXT,
    "type" "ConsentType" NOT NULL,
    "textVersion" TEXT NOT NULL,
    "decision" "ConsentDecision" NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Consent_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Consent_one_subject_check" CHECK (num_nonnulls("anonymousSessionId", "channelIdentityId") = 1)
);

-- CreateTable
CREATE TABLE "InboundEvent" (
    "id" TEXT NOT NULL,
    "provider" "ChannelProvider" NOT NULL,
    "externalEventId" TEXT NOT NULL,
    "status" "InboundEventStatus" NOT NULL DEFAULT 'pending',
    "requestFingerprint" TEXT NOT NULL,
    "messageId" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "InboundEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AnonymousSession_secretHash_key" ON "AnonymousSession"("secretHash");

-- CreateIndex
CREATE INDEX "AnonymousSession_expiresAt_idx" ON "AnonymousSession"("expiresAt");

-- CreateIndex
CREATE INDEX "Project_anonymousSessionId_idx" ON "Project"("anonymousSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_projectId_key" ON "Conversation"("projectId");

-- CreateIndex
CREATE INDEX "Conversation_expiresAt_idx" ON "Conversation"("expiresAt");

-- CreateIndex
CREATE INDEX "ConversationMessage_conversationId_createdAt_idx" ON "ConversationMessage"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "ConversationMessage_channelIdentityId_idx" ON "ConversationMessage"("channelIdentityId");

-- CreateIndex
CREATE UNIQUE INDEX "ConversationMessage_conversationId_channel_idempotencyKey_key" ON "ConversationMessage"("conversationId", "channel", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "ChannelIdentity_provider_externalIdHash_key" ON "ChannelIdentity"("provider", "externalIdHash");

-- CreateIndex
CREATE INDEX "Consent_anonymousSessionId_type_recordedAt_idx" ON "Consent"("anonymousSessionId", "type", "recordedAt");

-- CreateIndex
CREATE INDEX "Consent_channelIdentityId_type_recordedAt_idx" ON "Consent"("channelIdentityId", "type", "recordedAt");

-- CreateIndex
CREATE INDEX "InboundEvent_messageId_idx" ON "InboundEvent"("messageId");

-- CreateIndex
CREATE UNIQUE INDEX "InboundEvent_provider_externalEventId_key" ON "InboundEvent"("provider", "externalEventId");

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_anonymousSessionId_fkey" FOREIGN KEY ("anonymousSessionId") REFERENCES "AnonymousSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversationMessage" ADD CONSTRAINT "ConversationMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversationMessage" ADD CONSTRAINT "ConversationMessage_channelIdentityId_fkey" FOREIGN KEY ("channelIdentityId") REFERENCES "ChannelIdentity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Consent" ADD CONSTRAINT "Consent_anonymousSessionId_fkey" FOREIGN KEY ("anonymousSessionId") REFERENCES "AnonymousSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Consent" ADD CONSTRAINT "Consent_channelIdentityId_fkey" FOREIGN KEY ("channelIdentityId") REFERENCES "ChannelIdentity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InboundEvent" ADD CONSTRAINT "InboundEvent_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "ConversationMessage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
