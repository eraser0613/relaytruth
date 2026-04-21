type TextBlock = {
  type: "text";
  text: string;
};

type CanonicalAnthropicMessage = {
  id: string;
  type: "message";
  role: "assistant";
  content: TextBlock[];
  stop_reason: string | null;
  model: string;
  usage?: Record<string, unknown>;
};

export type AdaptedAnthropicResponse = {
  repaired: boolean;
  issues: string[];
  message: CanonicalAnthropicMessage | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function firstString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function extractTextFromAnthropicLikePayload(payload: Record<string, unknown>): string | null {
  const content = payload.content;
  if (Array.isArray(content)) {
    const parts = content
      .map((item) => {
        if (!isRecord(item)) return null;
        return firstString(item.text);
      })
      .filter((item): item is string => item !== null);
    if (parts.length > 0) {
      return parts.join("\n");
    }
  }
  return null;
}

function extractTextFromOpenAILikePayload(payload: Record<string, unknown>): string | null {
  const choices = payload.choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    return null;
  }
  const first = choices[0];
  if (!isRecord(first)) {
    return null;
  }

  const message = first.message;
  if (!isRecord(message)) {
    return null;
  }

  const directContent = message.content;
  if (typeof directContent === "string" && directContent.length > 0) {
    return directContent;
  }

  if (Array.isArray(directContent)) {
    const parts = directContent
      .map((item) => {
        if (!isRecord(item)) return null;
        return firstString(item.text);
      })
      .filter((item): item is string => item !== null);
    if (parts.length > 0) {
      return parts.join("\n");
    }
  }

  return null;
}

function buildCanonicalMessage(
  payload: Record<string, unknown>,
  text: string,
): CanonicalAnthropicMessage {
  const id = firstString(payload.id) ?? "resp_repaired";
  const model = firstString(payload.model) ?? "unknown-model";
  const stopReason = typeof payload.stop_reason === "string" ? payload.stop_reason : null;

  return {
    id,
    type: "message",
    role: "assistant",
    content: [{ type: "text", text }],
    stop_reason: stopReason,
    model,
    usage: isRecord(payload.usage) ? payload.usage : undefined,
  };
}

export function adaptAnthropicResponse(payload: unknown): AdaptedAnthropicResponse {
  if (!isRecord(payload)) {
    return {
      repaired: false,
      issues: ["响应不是 JSON object，无法适配。"],
      message: null,
    };
  }

  if (isRecord(payload.error)) {
    return {
      repaired: false,
      issues: ["上游直接返回错误对象，无法修复为 assistant message。"],
      message: null,
    };
  }

  const issues: string[] = [];
  const anthropicText = extractTextFromAnthropicLikePayload(payload);
  if (anthropicText) {
    return {
      repaired: false,
      issues,
      message: buildCanonicalMessage(payload, anthropicText),
    };
  }

  const usage = isRecord(payload.usage) ? payload.usage : undefined;
  const outputTokens = typeof usage?.output_tokens === "number" ? usage.output_tokens : null;
  if (outputTokens !== null && outputTokens > 0) {
    issues.push("Anthropic 响应中 output_tokens > 0，但 content.text 为空。")
  }

  const openAIText = extractTextFromOpenAILikePayload(payload);
  if (openAIText) {
    issues.push("已从 OpenAI 风格 choices.message.content 回填 Anthropic content。")
    return {
      repaired: true,
      issues,
      message: buildCanonicalMessage(payload, openAIText),
    };
  }

  const fallbackReasoning = firstString(payload.output_text) ?? firstString(payload.text);
  if (fallbackReasoning) {
    issues.push("已从备用文本字段回填 Anthropic content。")
    return {
      repaired: true,
      issues,
      message: buildCanonicalMessage(payload, fallbackReasoning),
    };
  }

  issues.push("未找到可恢复的文本字段，响应适配失败。")
  return {
    repaired: false,
    issues,
    message: null,
  };
}
