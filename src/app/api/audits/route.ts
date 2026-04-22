import { NextResponse } from "next/server";
import { adaptAnthropicResponse } from "@/lib/anthropicResponseAdapter";
import {
  buildAnthropicMinimalEnvelope,
  buildClaudeCodeEnvelope,
  buildResponseChecks,
  filterGatewayResponseHeaders,
  type ProbeMessage,
  type ProbeMode,
  type ProbeToolDefinition,
} from "@/lib/claudeCodeEnvelope";

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as {
      endpoint?: string;
      apiKey?: string;
      claimedModel?: string;
      requestModel?: string;
      prompt?: string;
      probeMode?: ProbeMode;
      messages?: ProbeMessage[];
      tools?: ProbeToolDefinition[];
    };

    if (!payload.endpoint || !payload.apiKey || !payload.claimedModel || !payload.requestModel) {
      return NextResponse.json(
        {
          error: "endpoint、apiKey、claimedModel、requestModel 为必填项。",
        },
        { status: 400 },
      );
    }

    const probeMode = payload.probeMode === "anthropic-minimal" ? payload.probeMode : "claude-code";
    const envelopeInput = {
      prompt: payload.prompt?.trim() || "你好",
      apiKey: payload.apiKey,
      baseUrl: payload.endpoint,
      requestModel: payload.requestModel,
      claimedModel: payload.claimedModel,
      messages: payload.messages,
      tools: payload.tools,
    };

    const envelope =
      probeMode === "anthropic-minimal"
        ? buildAnthropicMinimalEnvelope(envelopeInput)
        : buildClaudeCodeEnvelope(envelopeInput);

    const upstream = await fetch(envelope.url, {
      method: "POST",
      headers: envelope.headers,
      body: JSON.stringify(envelope.body),
    });

    const rawText = await upstream.text();
    let parsed: unknown = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = null;
    }

    const adapted = adaptAnthropicResponse(parsed);
    const { raw: rawHeaders, filtered: filteredHeaders } = filterGatewayResponseHeaders(upstream.headers);
    const responseChecks = buildResponseChecks(rawHeaders, filteredHeaders);

    return NextResponse.json({
      ok: upstream.ok,
      status: upstream.status,
      request: {
        url: envelope.url,
        headers: envelope.headers,
        body: envelope.body,
        meta: envelope.meta,
      },
      response: {
        headers: filteredHeaders,
        rawHeaders,
        text: rawText,
        json: parsed,
        adapted,
        checks: responseChecks,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 },
    );
  }
}
