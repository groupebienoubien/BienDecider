export type Channel = "web" | "whatsapp";

export type ConversationStatus = "active" | "abandoned" | "closed";
export type ProjectMaturity = "exploration" | "need_clarified" | "ready_to_share";
export type ProjectFieldStatus =
  | "confirmed"
  | "inferred"
  | "to_confirm"
  | "unknown"
  | "conflicted";

export type UniversalFieldKey =
  | "activite"
  | "probleme"
  | "utilisateurs"
  | "objectif"
  | "actuel"
  | "perimetre"
  | "contraintes"
  | "reussite"
  | "exclusions"
  | "hypotheses";

export type ProjectFieldRef =
  | { scope: "universal"; key: UniversalFieldKey }
  | { scope: "specialized"; blockId: string; key: string };

export type ProjectFieldValue =
  | string
  | number
  | boolean
  | null
  | readonly ProjectFieldValue[]
  | { readonly [key: string]: ProjectFieldValue };

export interface ProjectFact {
  id: string;
  field: ProjectFieldRef;
  value: ProjectFieldValue;
  status: ProjectFieldStatus;
  source: { kind: "user" | "ai"; messageId: string } | { kind: "sheet"; messageId?: never };
}

export type ProjectChange =
  | { kind: "add_fact"; fact: ProjectFact }
  | { kind: "replace_fact"; previousFactId: string; fact: ProjectFact }
  | { kind: "remove_fact"; factId: string };

export type SpecializedBlockType =
  | "application" | "automation" | "ai" | "site" | "integration" | "business_tool" | "other";

export interface ProjectBlock {
  id: string;
  type: SpecializedBlockType | null;
  title: string;
  active: boolean;
  position: number;
  schemaVersion: number;
}

export type BlockChange =
  | { kind: "create_block"; block: ProjectBlock }
  | { kind: "rename_block"; blockId: string; title: string; previousTitle: string }
  | { kind: "remove_block"; blockId: string };

export interface EngineMetrics {
  promptVersion: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

export interface ConsentEvent {
  type: "whatsapp_session";
  subject:
    | { kind: "anonymous_session"; anonymousSessionId: string }
    | { kind: "channel_identity"; channelIdentityId: string };
  textVersion: string;
  decision: "granted" | "refused" | "revoked";
  recordedAt: string;
}

export type CommandOrigin =
  | { channel: "web" }
  | { channel: "whatsapp"; channelIdentityId: string };

export type CoreCommand = CommandOrigin & {
  // Guest session id or account id, resolved server-side from a verified cookie; never client-supplied.
  ownerId: string;
  conversationId: string;
  projectId: string;
  content:
    | { kind: "text"; text: string }
    | { kind: "quick_reply"; actionId: string };
  idempotencyKey: string;
  expectedProjectVersion: number;
};

// Optional structure of an assistant reply. `text` stays complete on its own;
// channels unable to render this structure simply ignore it.
export interface ResponseNote {
  label: string;
  value: string;
  status: Extract<ProjectFieldStatus, "confirmed" | "inferred" | "to_confirm">;
}

export type ResponseCard =
  | {
      type: "ideas";
      lead: string;
      intro: string;
      ask: string;
      items: readonly { n: number; title: string; kind: string; why: string; limit: string }[];
    }
  | {
      type: "recap";
      lead: string;
      intro: string;
      ask: string;
      rows: readonly { label: string; values: readonly string[]; section?: string }[];
    };

export interface ResponseDisplay {
  notes: readonly ResponseNote[];
  card: ResponseCard | null;
}

export type CoreResult =
  | {
      status: "processed";
      response: { messageId: string; text: string; display?: ResponseDisplay };
      changes: readonly ProjectChange[];
      projectVersion: number;
      maturity: ProjectMaturity;
      quickActions: readonly { id: string; label: string }[];
      consentEvents: readonly ConsentEvent[];
      summaryValidated: boolean;
      blockChanges?: readonly BlockChange[];
      engineMetrics?: EngineMetrics;
    }
  | { status: "version_conflict"; currentProjectVersion: number }
  | { status: "idempotency_conflict" }
  | { status: "consent_required" }
  | { status: "engine_unavailable"; reason?: "turn_limit" }
  | { status: "not_found" }
  | { status: "expired" };
