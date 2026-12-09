CREATE TYPE "MonitoringEventType" AS ENUM ('login_success', 'login_failure', 'password_reset_requested', 'purge_run');

CREATE TABLE "MonitoringEvent" (
    "id" TEXT NOT NULL,
    "type" "MonitoringEventType" NOT NULL,
    "userId" TEXT,
    "device" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MonitoringEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LlmCall" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "turnId" TEXT NOT NULL,
    "userId" TEXT,
    "guestId" TEXT,
    "projectId" TEXT,
    "channel" "Channel" NOT NULL,
    "engine" TEXT NOT NULL,
    "model" TEXT,
    "promptVersion" TEXT,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "latencyMs" INTEGER NOT NULL,
    "callStatus" TEXT NOT NULL,
    "turnStatus" TEXT NOT NULL,

    CONSTRAINT "LlmCall_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MonitoringEvent_type_createdAt_idx" ON "MonitoringEvent"("type", "createdAt");
CREATE INDEX "MonitoringEvent_userId_idx" ON "MonitoringEvent"("userId");
CREATE INDEX "LlmCall_createdAt_idx" ON "LlmCall"("createdAt");
CREATE INDEX "LlmCall_userId_createdAt_idx" ON "LlmCall"("userId", "createdAt");
CREATE INDEX "LlmCall_projectId_createdAt_idx" ON "LlmCall"("projectId", "createdAt");

ALTER TABLE "MonitoringEvent" ADD CONSTRAINT "MonitoringEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LlmCall" ADD CONSTRAINT "LlmCall_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;