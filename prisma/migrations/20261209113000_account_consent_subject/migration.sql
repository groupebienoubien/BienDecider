ALTER TABLE "Consent" DROP CONSTRAINT "Consent_one_subject_check";
ALTER TABLE "Consent" ADD CONSTRAINT "Consent_one_subject_check" CHECK (
  ("anonymousSessionId" IS NOT NULL AND "userId" IS NULL AND "channelIdentityId" IS NULL)
  OR ("anonymousSessionId" IS NULL AND "userId" IS NOT NULL)
  OR ("anonymousSessionId" IS NULL AND "userId" IS NULL AND "channelIdentityId" IS NOT NULL)
);
