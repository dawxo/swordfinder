import type { ApiErrorResponse, EchoResponse } from "../shared/contract";

function jsonResponse(
  body: EchoResponse | ApiErrorResponse,
  status: number,
  extraHeaders?: Record<string, string>,
): Response {
  return Response.json(body, { status, headers: extraHeaders });
}

export default {
  async fetch(request): Promise<Response> {
    const requestUrl = new URL(request.url);

    if (requestUrl.pathname !== "/api/words") {
      return jsonResponse({ error: "not_found" }, 404);
    }

    if (request.method !== "POST") {
      return jsonResponse({ error: "method_not_allowed" }, 405, {
        Allow: "POST",
      });
    }

    let requestBody: unknown;
    try {
      requestBody = await request.json();
    } catch {
      return jsonResponse({ error: "invalid_json" }, 400);
    }

    if (
      typeof requestBody !== "object" ||
      requestBody === null ||
      !("query" in requestBody) ||
      typeof requestBody.query !== "string"
    ) {
      return jsonResponse({ error: "invalid_query" }, 400);
    }

    const trimmedQuery = requestBody.query.trim();
    if (trimmedQuery.length === 0) {
      return jsonResponse({ error: "empty_query" }, 400);
    }

    return jsonResponse({ echo: trimmedQuery }, 200);
  },
} satisfies ExportedHandler<Env>;
