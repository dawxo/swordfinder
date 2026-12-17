import type { ApiErrorResponse, WordsResponse } from "../shared/contract";
import { filterWordsResponse } from "./filter";
import { fetchGeminiWords } from "./gemini";

const MAX_QUERY_LENGTH = 80;

type ParsedQueryResult =
  { ok: true; trimmedQuery: string } | { ok: false; error: string };

function jsonResponse(
  body: WordsResponse | ApiErrorResponse,
  status: number,
  extraHeaders?: Record<string, string>,
): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

// Widens bindings.text() literal types and safely handles unset runtime secrets.
function readEnvString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

async function parseWordsQuery(request: Request): Promise<ParsedQueryResult> {
  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return { ok: false, error: "invalid_json" };
  }

  if (
    typeof requestBody !== "object" ||
    requestBody === null ||
    !("query" in requestBody) ||
    typeof requestBody.query !== "string"
  ) {
    return { ok: false, error: "invalid_query" };
  }

  const trimmedQuery = requestBody.query.trim();
  if (trimmedQuery.length === 0) {
    return { ok: false, error: "empty_query" };
  }

  if (trimmedQuery.length > MAX_QUERY_LENGTH) {
    return { ok: false, error: "query_too_long" };
  }

  return { ok: true, trimmedQuery };
}

async function handleWordsRequest(
  request: Request,
  env: Env,
): Promise<Response> {
  const requestUrl = new URL(request.url);

  if (requestUrl.pathname !== "/api/words") {
    return jsonResponse({ error: "not_found" }, 404);
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, {
      Allow: "POST",
    });
  }

  const clientKey = request.headers.get("cf-connecting-ip") ?? "local";
  const rateLimitOutcome = await env.WORDS_RATE_LIMITER.limit({
    key: clientKey,
  });
  if (!rateLimitOutcome.success) {
    return jsonResponse({ error: "rate_limited" }, 429);
  }

  const parsedQuery = await parseWordsQuery(request);
  if (!parsedQuery.ok) {
    return jsonResponse({ error: parsedQuery.error }, 400);
  }

  const apiKey = readEnvString(env.GEMINI_API_KEY);
  const model = readEnvString(env.GEMINI_MODEL);
  const thinkingLevel = readEnvString(env.GEMINI_THINKING_LEVEL);

  if (!apiKey || !model) {
    return jsonResponse({ error: "server_not_configured" }, 500);
  }

  const geminiResult = await fetchGeminiWords({
    apiKey,
    model,
    thinkingLevel,
    query: parsedQuery.trimmedQuery,
  });

  switch (geminiResult.kind) {
    case "timeout":
      return jsonResponse({ error: "upstream_timeout" }, 504);
    case "rate_limited":
      return jsonResponse({ error: "upstream_rate_limited" }, 429);
    case "safety_blocked":
      return jsonResponse({ note: geminiResult.note, categories: [] }, 200);
    case "upstream_error":
      return jsonResponse({ error: "upstream_error" }, 502);
    case "ok": {
      const filteredResponse = filterWordsResponse(
        geminiResult.payload,
        parsedQuery.trimmedQuery,
      );
      if (filteredResponse === null) {
        console.error("Gemini payload failed post-parse schema validation");
        return jsonResponse({ error: "invalid_upstream_response" }, 502);
      }
      return jsonResponse(filteredResponse, 200);
    }
  }
}

export default {
  async fetch(request, env): Promise<Response> {
    try {
      return await handleWordsRequest(request, env);
    } catch (error: unknown) {
      const errorName = error instanceof Error ? error.name : "UnknownError";
      console.error("Unhandled Worker error", { errorName });
      return jsonResponse({ error: "internal_error" }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
