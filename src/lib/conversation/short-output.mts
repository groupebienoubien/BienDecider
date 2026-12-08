export interface ShortOutputLimits {
  readonly maxTextLength: number;
  readonly maxQuickReplies: number;
  readonly maxLabelLength: number;
}

// WhatsApp interactive reply buttons: three buttons, 20-character titles, 1024-character body.
export const WHATSAPP_SHORT_LIMITS: ShortOutputLimits = {
  maxTextLength: 1024,
  maxQuickReplies: 3,
  maxLabelLength: 20,
};

export interface ShortReply {
  readonly text: string;
  readonly quickReplies: readonly { readonly id: string; readonly label: string }[];
  // True when something was left out and the full answer must be read on the Web.
  readonly continueOnWeb: boolean;
}

const ELLIPSIS = "…";

function splitSentences(text: string): string[] {
  return text.match(/[^.!?…]+(?:[.!?…]+["»”’)]*|$)/g)?.map((part) => part.trim()).filter(Boolean) ?? [];
}

function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - ELLIPSIS.length)).trimEnd()}${ELLIPSIS}`;
}

function shortenText(text: string, maxLength: number): { text: string; dropped: boolean } {
  const normalized = text.replace(/\s+/g, " ").trim();
  const sentences = splitSentences(normalized);
  const questionIndex = sentences.findLastIndex((sentence) => sentence.endsWith("?"));
  const question = questionIndex >= 0 ? sentences[questionIndex] : undefined;
  const others = sentences.filter((sentence, index) => index !== questionIndex && !sentence.endsWith("?"));
  let dropped = sentences.length !== others.length + (question ? 1 : 0);

  const budget = maxLength - (question ? question.length + 1 : 0);
  const kept: string[] = [];
  let used = 0;
  for (const sentence of others) {
    const cost = sentence.length + (kept.length ? 1 : 0);
    if (used + cost > budget) {
      dropped = true;
      break;
    }
    kept.push(sentence);
    used += cost;
  }
  if (question) kept.push(question);
  const result = kept.join(" ");
  if (result.length > maxLength) return { text: clip(result, maxLength), dropped: true };
  if (result.length === 0) return { text: clip(normalized, maxLength), dropped: normalized.length > maxLength };
  return { text: result, dropped };
}

export function toShortReply(
  output: {
    readonly text: string;
    readonly quickActions: readonly { readonly id: string; readonly label: string }[];
  },
  limits: ShortOutputLimits = WHATSAPP_SHORT_LIMITS,
): ShortReply {
  const { text, dropped } = shortenText(output.text, limits.maxTextLength);
  const quickReplies = output.quickActions.slice(0, limits.maxQuickReplies).map((action) => ({
    id: action.id,
    label: clip(action.label.replace(/\s+/g, " ").trim(), limits.maxLabelLength),
  }));
  return {
    text,
    quickReplies,
    continueOnWeb: dropped || output.quickActions.length > limits.maxQuickReplies,
  };
}
