export type EvaluationErrorCode =
  | "unconfigured"
  | "timeout"
  | "rate_limited"
  | "auth_failed"
  | "invalid_response"
  | "provider_error"
  | "network_error"
  | "invalid_request"
  | "unknown";

export class EvaluationError extends Error {
  code: EvaluationErrorCode;

  constructor(message: string, code: EvaluationErrorCode = "unknown") {
    super(message);
    this.name = "EvaluationError";
    this.code = code;
  }
}
