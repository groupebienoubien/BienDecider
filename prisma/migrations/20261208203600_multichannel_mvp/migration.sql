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

-- CreateEnum
CREATE TYPE "SpecializedBlockType" AS ENUM ('application', 'automation', 'ai', 'site', 'integration', 'business_tool');

-- CreateEnum
CREATE TYPE "ProjectFieldStatus" AS ENUM ('confirmed', 'inferred', 'to_confirm', 'unknown', 'conflicted');

-- CreateEnum
CREATE TYPE "ProjectFieldSource" AS ENUM ('user', 'ai');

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
    "summaryValidated" BOOLEAN NOT NULL DEFAULT false,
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
    "dialogue" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConversationMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "role" "MessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "channel" "Channel" NOT NULL,
    "channelIdentityId" TEXT,
    "externalMessageId" TEXT,
    "idempotencyKey" TEXT,
    "requestFingerprint" TEXT,
    "coreResult" JSONB,
    "appliedVersion" INTEGER,
    "turnNumber" INTEGER NOT NULL,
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

-- CreateTable
CREATE TABLE "ProjectBlock" (
    "projectId" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "type" "SpecializedBlockType",
    "title" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL,
    "schemaVersion" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ProjectBlock_pkey" PRIMARY KEY ("projectId","id")
);

-- CreateTable
CREATE TABLE "ProjectField" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "blockId" TEXT,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "status" "ProjectFieldStatus" NOT NULL,
    "source" "ProjectFieldSource" NOT NULL,
    "sourceMessageId" TEXT NOT NULL,
    "createdInVersion" INTEGER NOT NULL,
    "retiredInVersion" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectField_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProjectField_version_order_check" CHECK ("retiredInVersion" > "createdInVersion")
);

-- CreateTable
CREATE TABLE "ProjectVersion" (
    "projectId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "previousNumber" INTEGER,
    "cause" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "blockChanges" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectVersion_pkey" PRIMARY KEY ("projectId","number"),
    CONSTRAINT "ProjectVersion_previous_number_check" CHECK ("previousNumber" < "number")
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
CREATE UNIQUE INDEX "Conversation_id_projectId_key" ON "Conversation"("id", "projectId");

-- CreateIndex
CREATE UNIQUE INDEX "ConversationMessage_conversationId_turnNumber_role_key" ON "ConversationMessage"("conversationId", "turnNumber", "role");

-- CreateIndex
CREATE INDEX "ConversationMessage_channelIdentityId_idx" ON "ConversationMessage"("channelIdentityId");

-- CreateIndex
CREATE UNIQUE INDEX "ConversationMessage_projectId_id_key" ON "ConversationMessage"("projectId", "id");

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

-- CreateIndex
CREATE INDEX "ProjectField_projectId_blockId_key_retiredInVersion_idx" ON "ProjectField"("projectId", "blockId", "key", "retiredInVersion");

-- CreateIndex
CREATE INDEX "ProjectField_projectId_sourceMessageId_idx" ON "ProjectField"("projectId", "sourceMessageId");

-- CreateIndex
CREATE INDEX "ProjectField_projectId_createdInVersion_idx" ON "ProjectField"("projectId", "createdInVersion");

-- CreateIndex
CREATE INDEX "ProjectField_projectId_retiredInVersion_idx" ON "ProjectField"("projectId", "retiredInVersion");

-- CreateIndex
CREATE INDEX "ProjectVersion_projectId_previousNumber_idx" ON "ProjectVersion"("projectId", "previousNumber");

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_anonymousSessionId_fkey" FOREIGN KEY ("anonymousSessionId") REFERENCES "AnonymousSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversationMessage" ADD CONSTRAINT "ConversationMessage_conversationId_projectId_fkey" FOREIGN KEY ("conversationId", "projectId") REFERENCES "Conversation"("id", "projectId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversationMessage" ADD CONSTRAINT "ConversationMessage_channelIdentityId_fkey" FOREIGN KEY ("channelIdentityId") REFERENCES "ChannelIdentity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Consent" ADD CONSTRAINT "Consent_anonymousSessionId_fkey" FOREIGN KEY ("anonymousSessionId") REFERENCES "AnonymousSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Consent" ADD CONSTRAINT "Consent_channelIdentityId_fkey" FOREIGN KEY ("channelIdentityId") REFERENCES "ChannelIdentity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InboundEvent" ADD CONSTRAINT "InboundEvent_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "ConversationMessage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectBlock" ADD CONSTRAINT "ProjectBlock_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectField" ADD CONSTRAINT "ProjectField_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectField" ADD CONSTRAINT "ProjectField_projectId_blockId_fkey" FOREIGN KEY ("projectId", "blockId") REFERENCES "ProjectBlock"("projectId", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectField" ADD CONSTRAINT "ProjectField_projectId_sourceMessageId_fkey" FOREIGN KEY ("projectId", "sourceMessageId") REFERENCES "ConversationMessage"("projectId", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectField" ADD CONSTRAINT "ProjectField_projectId_createdInVersion_fkey" FOREIGN KEY ("projectId", "createdInVersion") REFERENCES "ProjectVersion"("projectId", "number") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectField" ADD CONSTRAINT "ProjectField_projectId_retiredInVersion_fkey" FOREIGN KEY ("projectId", "retiredInVersion") REFERENCES "ProjectVersion"("projectId", "number") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectVersion" ADD CONSTRAINT "ProjectVersion_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectVersion" ADD CONSTRAINT "ProjectVersion_projectId_previousNumber_fkey" FOREIGN KEY ("projectId", "previousNumber") REFERENCES "ProjectVersion"("projectId", "number") ON DELETE NO ACTION ON UPDATE CASCADE;

COMMIT;
