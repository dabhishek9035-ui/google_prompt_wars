/** Typed errors for the AI layer, mapped to honest user-facing messages. */

export type AiErrorCode =
  | "missing_key"
  | "rate_limited"
  | "timeout"
  | "network"
  | "invalid_output"
  | "provider_error";

export class AiError extends Error {
  readonly code: AiErrorCode;
  readonly status: number;
  /** Safe to show to users; contains no provider internals or secrets. */
  readonly userMessage: string;

  constructor(code: AiErrorCode, userMessage: string, status = 500, cause?: unknown) {
    super(`AI error [${code}]: ${userMessage}`);
    this.name = "AiError";
    this.code = code;
    this.status = status;
    this.userMessage = userMessage;
    this.cause = cause;
  }
}

export function isAiError(value: unknown): value is AiError {
  return value instanceof AiError;
}
