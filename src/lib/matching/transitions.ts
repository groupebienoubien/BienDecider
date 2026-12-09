export type InterestStatus = "pending" | "accepted" | "declined";
export type InterestState = { status: InterestStatus; selected: boolean };
export type InterestAction = "withdraw" | "accept" | "decline" | "select";

export const actionActors = {
  withdraw: "developer",
  accept: "owner",
  decline: "owner",
  select: "owner",
} as const satisfies Record<InterestAction, "owner" | "developer">;

// `null` means the interest is deleted together with its thread.
export type TransitionResult = { ok: true; next: InterestState | null } | { ok: false };

export function transition(state: InterestState, action: InterestAction): TransitionResult {
  const { status, selected } = state;
  switch (action) {
    case "withdraw":
      return status === "pending" || (status === "accepted" && !selected) ? { ok: true, next: null } : { ok: false };
    case "accept":
      return status === "pending" ? { ok: true, next: { status: "accepted", selected: false } } : { ok: false };
    case "decline":
      return status === "pending" || status === "accepted"
        ? { ok: true, next: { status: "declined", selected: false } } : { ok: false };
    case "select":
      return status === "accepted" && !selected ? { ok: true, next: { status: "accepted", selected: true } } : { ok: false };
  }
}

export function allowedActions(state: InterestState, actor: "owner" | "developer") {
  return (Object.keys(actionActors) as InterestAction[])
    .filter((action) => actionActors[action] === actor && transition(state, action).ok);
}

// The thread and the owner's first name are open to the developer only after acceptance (D26).
export function threadOpen(state: InterestState) {
  return state.status === "accepted";
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? "";
}
