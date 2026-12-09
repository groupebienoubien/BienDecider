ALTER TYPE "ProjectFieldSource" ADD VALUE 'sheet';
ALTER TABLE "ProjectField" ALTER COLUMN "sourceMessageId" DROP NOT NULL;
ALTER TABLE "Conversation" ADD COLUMN "undo" JSONB;
ALTER TABLE "ConversationMessage" ADD COLUMN "undoneAt" TIMESTAMP(3);
