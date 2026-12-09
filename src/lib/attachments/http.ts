import { json } from "@/lib/conversation/web-api";
import type { AttachmentError } from "./rules";

const errorStatus: Record<AttachmentError, number> = {
  invalid_input: 400, invalid_name: 400, invalid_type: 415, empty: 400, too_large: 413, limit_reached: 409,
  confirmation_required: 400, invalid_content: 415, incomplete: 409, thread_closed: 409, not_found: 404,
  internal_error: 500, network: 503,
};

export function attachmentResponse(result: { status: "error"; error: AttachmentError } | { status: string }, ok = 200) {
  return "error" in result ? json(result, errorStatus[result.error]) : json(result, ok);
}
