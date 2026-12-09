import { createHash } from "node:crypto";
import type {
  CoreCommand,
  CoreResult,
  ProjectMaturity,
} from "./contracts.ts";

// A verified guest session, or a signed-in account whose session the caller already checked.
export interface VerifiedSession {
  readonly id: string;
  readonly expiresAt: Date;
  readonly invalidatedAt: Date | null;
}

export interface ConversationState {
  readonly conversationId: string;
  readonly projectId: string;
  // Guest session id or account id, whichever owns the project.
  readonly ownerId: string;
  readonly expiresAt: Date | null;
  readonly projectVersion: number;
  readonly maturity: ProjectMaturity;
}

type AccessFailure = Extract<CoreResult, { status: "not_found" | "expired" }>;
type Processed = Extract<CoreResult, { status: "processed" }>;
type SubmissionKey = Pick<CoreCommand, "conversationId" | "channel" | "idempotencyKey">;

interface RecordedSubmission {
  readonly fingerprint: string;
  readonly result: Processed;
}

function checkSession(session: VerifiedSession, now: Date): AccessFailure | undefined {
  if (session.invalidatedAt !== null) return { status: "not_found" };
  if (session.expiresAt <= now) return { status: "expired" };
}

export function startConversation(
  session: VerifiedSession,
  input: Pick<ConversationState, "conversationId" | "projectId" | "expiresAt">,
  now: Date,
): AccessFailure | { status: "created"; state: ConversationState } {
  const failure = checkSession(session, now);
  if (failure) return failure;
  if (input.expiresAt !== null && input.expiresAt <= now) return { status: "expired" };

  return {
    status: "created",
    state: {
      ...input,
      ownerId: session.id,
      projectVersion: 0,
      maturity: "exploration",
    },
  };
}

export function resumeConversation(
  session: VerifiedSession,
  target: Pick<ConversationState, "conversationId" | "projectId">,
  state: ConversationState | null,
  now: Date,
): AccessFailure | { status: "resumed"; state: ConversationState } {
  if (
    !state ||
    state.ownerId !== session.id ||
    state.conversationId !== target.conversationId ||
    state.projectId !== target.projectId
  ) {
    return { status: "not_found" };
  }

  const failure = checkSession(session, now);
  if (failure) return failure;
  if (state.expiresAt !== null && state.expiresAt <= now) return { status: "expired" };
  return { status: "resumed", state };
}

export async function prepareSubmission<NewResult extends Processed>(
  session: VerifiedSession,
  state: ConversationState | null,
  command: CoreCommand,
  now: Date,
  findRecorded: (key: SubmissionKey) => Promise<RecordedSubmission | undefined>,
  runTurn: (state: ConversationState, command: CoreCommand) => Promise<NewResult>,
): Promise<
  | { kind: "rejected"; result: Exclude<CoreResult, Processed> }
  | { kind: "replayed"; result: Processed }
  | { kind: "new"; key: SubmissionKey; fingerprint: string; result: NewResult }
> {
  if (command.ownerId !== session.id) {
    return { kind: "rejected", result: { status: "not_found" } };
  }
  const access = resumeConversation(session, command, state, now);
  if (access.status !== "resumed") return { kind: "rejected", result: access };

  const key = {
    conversationId: command.conversationId,
    channel: command.channel,
    idempotencyKey: command.idempotencyKey,
  };
  const content = command.content;
  const fingerprint = createHash("sha256")
    .update(JSON.stringify([
      command.expectedProjectVersion,
      content.kind,
      content.kind === "text" ? content.text : content.actionId,
    ]))
    .digest("hex");
  const recorded = await findRecorded(key);
  if (recorded) {
    return recorded.fingerprint === fingerprint
      ? { kind: "replayed", result: recorded.result }
      : { kind: "rejected", result: { status: "idempotency_conflict" } };
  }

  if (command.expectedProjectVersion !== access.state.projectVersion) {
    return {
      kind: "rejected",
      result: { status: "version_conflict", currentProjectVersion: access.state.projectVersion },
    };
  }

  return { kind: "new", key, fingerprint, result: await runTurn(access.state, command) };
}
