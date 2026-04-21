import { createHash, randomUUID } from "node:crypto";

export type ProbeMode = "claude-code" | "anthropic-minimal";

type BaseEnvelopeInput = {
  prompt: string;
  apiKey: string;
  baseUrl: string;
  requestModel: string;
  claimedModel?: string;
  systemPrompt?: string[];
};

export type ProbeEnvelope = {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
  meta: {
    probeMode: ProbeMode;
    sessionId: string;
    userAgent: string;
    promptFingerprint: string;
  };
};

const DEFAULT_VERSION = "999.0.0-relaytruth";
const DEFAULT_BETAS = [
  "claude-code-20250219",
  "interleaved-thinking-2025-05-14",
  "context-management-2025-06-27",
  "prompt-caching-scope-2026-01-05",
].join(",");

const DEFAULT_SYSTEM_PROMPT = [
  "You are Claude Code, Anthropic's official CLI for Claude.",
  "# System\n - All text you output outside of tool use is displayed to the user. Output text to communicate with the user. Use Markdown when helpful.",
  "# Doing tasks\n - The user will primarily request software-engineering work. Read code before changing it. Prefer minimal, correct changes.",
  "# Tone and style\n - Be concise and direct. Reference files using file_path:line_number when relevant.",
  "# Output efficiency\n - Go straight to the point. Keep text brief unless detail is necessary.",
] as const;

const MINIMAL_ANTHROPIC_USER_AGENT = "RelayTruth-Anthropic-Minimal/0.1";

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/$/, "");
}

function buildUserAgent(version: string): string {
  return `claude-cli/${version} (external, cli)`;
}

function buildPromptFingerprint(prompt: string, seed: string): string {
  return createHash("sha256").update(`${seed}\n${prompt}`).digest("hex").slice(0, 5);
}

function buildAttributionHeader(version: string, fingerprint: string): string {
  return `x-anthropic-billing-header: cc_version=${version}.${fingerprint}; cc_entrypoint=cli;`;
}

function buildMetadata(sessionId: string): { user_id: string } {
  return {
    user_id: JSON.stringify({
      device_id: "relaytruth-device",
      account_uuid: "",
      session_id: sessionId,
    }),
  };
}

function buildAuthHeaders(apiKey: string): Record<string, string> {
  if (apiKey.startsWith("sk-")) {
    return {
      "x-api-key": apiKey,
    };
  }

  return {
    authorization: `Bearer ${apiKey}`,
  };
}

export function buildClaudeCodeEnvelope(input: BaseEnvelopeInput): ProbeEnvelope {
  const version = DEFAULT_VERSION;
  const sessionId = randomUUID();
  const promptFingerprint = buildPromptFingerprint(input.prompt, version);
  const systemPrompt = input.systemPrompt?.length ? input.systemPrompt : [...DEFAULT_SYSTEM_PROMPT];

  const body = {
    model: input.requestModel,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: input.prompt,
          },
        ],
      },
    ],
    system: [
      {
        type: "text",
        text: buildAttributionHeader(version, promptFingerprint),
      },
      ...systemPrompt.map((text) => ({
        type: "text",
        text,
      })),
    ],
    tools: [],
    metadata: buildMetadata(sessionId),
    max_tokens: 256,
    temperature: 1,
    stream: false,
  };

  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json",
    "anthropic-version": "2023-06-01",
    "anthropic-beta": DEFAULT_BETAS,
    "anthropic-dangerous-direct-browser-access": "true",
    "x-app": "cli",
    "user-agent": buildUserAgent(version),
    "x-claude-code-session-id": sessionId,
    "x-client-request-id": randomUUID(),
    "x-stainless-retry-count": "0",
    "x-stainless-runtime": "node",
    "x-stainless-lang": "js",
    "x-stainless-timeout": "600",
    "x-stainless-os": "Windows",
    "x-stainless-arch": "x64",
    "x-stainless-package-version": "0.80.0",
    "x-stainless-runtime-version": process.version,
    ...buildAuthHeaders(input.apiKey),
  };

  return {
    url: `${normalizeBaseUrl(input.baseUrl)}/v1/messages?beta=true`,
    headers,
    body,
    meta: {
      probeMode: "claude-code",
      sessionId,
      userAgent: headers["user-agent"],
      promptFingerprint,
    },
  };
}

export function buildAnthropicMinimalEnvelope(input: BaseEnvelopeInput): ProbeEnvelope {
  const promptFingerprint = buildPromptFingerprint(input.prompt, "anthropic-minimal");
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json",
    "anthropic-version": "2023-06-01",
    "user-agent": MINIMAL_ANTHROPIC_USER_AGENT,
    ...buildAuthHeaders(input.apiKey),
  };

  const body = {
    model: input.requestModel,
    max_tokens: 256,
    temperature: 1,
    stream: false,
    messages: [
      {
        role: "user",
        content: input.prompt,
      },
    ],
  };

  return {
    url: `${normalizeBaseUrl(input.baseUrl)}/v1/messages`,
    headers,
    body,
    meta: {
      probeMode: "anthropic-minimal",
      sessionId: "未设置",
      userAgent: headers["user-agent"],
      promptFingerprint,
    },
  };
}
