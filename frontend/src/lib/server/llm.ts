import {
  buildEvaluationPrompt,
  validateEvaluationResult,
  type EvaluationInput,
  type EvaluationResult,
} from "@/lib/evaluation/schemas";

/**
 * Server-side LLM boundary. This module must only be imported from
 * server code (route handlers) — the API key never reaches the browser.
 *
 * Provider-agnostic: any OpenAI-compatible chat completions endpoint
 * (DeepSeek, GLM, Groq, OpenAI, self-hosted gateways) works by setting
 * LLM_BASE_URL / LLM_MODEL / LLM_API_KEY.
 */

export type LLMErrorCode =
  | "unconfigured"
  | "timeout"
  | "rate_limited"
  | "auth_failed"
  | "invalid_response"
  | "provider_error"
  | "network_error";

export type LLMCallResult =
  | { ok: true; result: EvaluationResult; model: string }
  | { ok: false; code: LLMErrorCode; status: number; message: string };

/** Compact environmental summary — non-null features only. */
export function compactFeatures(input: EvaluationInput): Record<string, string | number> {
  const out: Record<string, string | number> = { node_id: input.node_id };
  (Object.keys(input) as (keyof EvaluationInput)[]).forEach((key) => {
    if (key === "node_id" || key === "timestamp") return;
    const value = input[key];
    if (value !== null && value !== undefined) {
      out[key] = typeof value === "number" ? Number(value.toFixed(3)) : String(value);
    }
  });
  return out;
}

export function parseJsonObject(content: string): Record<string, unknown> | null {
  const cleaned = content
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    return typeof parsed === "object" && parsed !== null ? parsed : null;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      const parsed = JSON.parse(match[0]);
      return typeof parsed === "object" && parsed !== null ? parsed : null;
    } catch {
      return null;
    }
  }
}

export function llmConfigured(): boolean {
  return Boolean(process.env.LLM_API_KEY);
}

export async function callLLM(input: EvaluationInput): Promise<LLMCallResult> {
  const apiKey = process.env.LLM_API_KEY ?? "";
  const baseUrl = (process.env.LLM_BASE_URL ?? "https://api.deepseek.com").replace(/\/+$/, "");
  const model = process.env.LLM_MODEL ?? "deepseek-chat";
  const timeoutMs = Number(process.env.LLM_TIMEOUT_MS ?? 12000);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: buildEvaluationPrompt(input) },
          { role: "user", content: JSON.stringify(compactFeatures(input)) },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        code: "auth_failed",
        status: 502,
        message: "LLM provider rejected the configured credentials.",
      };
    }
    if (res.status === 429) {
      return {
        ok: false,
        code: "rate_limited",
        status: 429,
        message: "LLM provider rate limit reached. Try again shortly.",
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        code: "provider_error",
        status: 502,
        message: `LLM provider returned HTTP ${res.status}.`,
      };
    }

    const data = await res.json();
    const content: string = data?.choices?.[0]?.message?.content ?? "";
    const parsed = parseJsonObject(content);
    if (!parsed) {
      return {
        ok: false,
        code: "invalid_response",
        status: 502,
        message: "LLM returned malformed JSON.",
      };
    }
    if (!validateEvaluationResult(parsed)) {
      return {
        ok: false,
        code: "invalid_response",
        status: 502,
        message: "LLM response failed schema validation.",
      };
    }

    const confidence =
      typeof parsed.confidence === "number"
        ? Math.min(1, Math.max(0, parsed.confidence))
        : null;

    const result: EvaluationResult = {
      hazard: parsed.hazard as EvaluationResult["hazard"],
      risk_score: parsed.risk_score as number,
      severity: parsed.severity as EvaluationResult["severity"],
      reason: parsed.reason as string,
      recommended_action: parsed.recommended_action as string,
      prediction_minutes:
        typeof parsed.prediction_minutes === "number" ? parsed.prediction_minutes : null,
      confidence,
    };
    return { ok: true, result, model };
  } catch (error) {
    clearTimeout(timer);
    const aborted = error instanceof Error && error.name === "AbortError";
    return aborted
      ? {
          ok: false,
          code: "timeout",
          status: 504,
          message: "LLM provider timed out.",
        }
      : {
          ok: false,
          code: "network_error",
          status: 502,
          message: "Could not reach the LLM provider.",
        };
  }
}
