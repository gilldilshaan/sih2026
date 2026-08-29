import { NextResponse } from "next/server";
import { mockEvaluationService } from "@/lib/evaluation/MockEvaluationService";
import {
  validateEvaluationResult,
  type EvaluationInput,
} from "@/lib/evaluation/schemas";
import { callLLM, llmConfigured } from "@/lib/server/llm";

/**
 * Server-side evaluation endpoint.
 *
 * Frontend ──POST /api/evaluate──▶ this handler ──▶ LLM provider
 *
 * The provider API key lives in server-only env vars and never reaches
 * the browser. Responses are schema-validated before they are returned;
 * malformed LLM output becomes a controlled error, never bad data.
 */

export const runtime = "nodejs";

function errorResponse(code: string, status: number, message: string) {
  return NextResponse.json({ ok: false, code, message }, { status });
}

function isValidInput(value: unknown): value is EvaluationInput {
  if (typeof value !== "object" || value === null) return false;
  const input = value as Record<string, unknown>;
  return typeof input.node_id === "string" && input.node_id.length > 0;
}

export async function POST(req: Request) {
  let body: { input?: unknown };
  try {
    body = await req.json();
  } catch {
    return errorResponse("invalid_request", 400, "Request body must be JSON.");
  }

  if (!isValidInput(body?.input)) {
    return errorResponse("invalid_request", 400, "Missing or invalid `input` (EvaluationInput).");
  }
  const input = body.input;

  const mode = (process.env.EVALUATION_MODE ?? "mock").toLowerCase();

  // Mock mode — deterministic local assessment, no API cost.
  if (mode === "mock") {
    const result = await mockEvaluationService.evaluate(input);
    return NextResponse.json({ ok: true, source: "local", result });
  }

  // API mode — call the configured provider through the server-side service.
  if (mode !== "api") {
    return errorResponse(
      "unconfigured",
      500,
      `Unknown EVALUATION_MODE "${mode}" (expected "mock" or "api").`
    );
  }
  if (!llmConfigured()) {
    return errorResponse(
      "unconfigured",
      500,
      "EVALUATION_MODE=api but LLM_API_KEY is not set on the server."
    );
  }

  const llm = await callLLM(input);
  if (!llm.ok) {
    return errorResponse(llm.code, llm.status, llm.message);
  }

  // Defense in depth: validate again before anything leaves the server.
  if (!validateEvaluationResult(llm.result)) {
    return errorResponse("invalid_response", 502, "LLM response failed schema validation.");
  }

  return NextResponse.json({
    ok: true,
    source: "llm",
    model: llm.model,
    result: llm.result,
  });
}
