"use client";

import { useEffect, useMemo, useState } from "react";
import { defaultAuditDraft } from "@/lib/mock-data";

type ChatRole = "user" | "assistant";

type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
};

type ChatRunResult = {
  ok: boolean;
  status: number;
  request: {
    meta: {
      probeMode: "claude-code";
      sessionId: string;
      userId: string;
      userAgent: string;
      promptFingerprint: string;
      sessionCache: "hit" | "miss";
      userIdCache: "hit" | "miss";
    };
  };
  response: {
    adapted: {
      repaired: boolean;
      issues: string[];
      message: {
        content?: { type?: string; text?: string }[];
      } | null;
    };
  };
};

type ChatState = {
  endpoint: string;
  apiKey: string;
  claimedModel: string;
  requestModel: string;
  messages: ChatMessage[];
};

const STORAGE_KEY = "relaytruth.chat.v1";
const defaultState: ChatState = {
  endpoint: defaultAuditDraft.endpoint,
  apiKey: "",
  claimedModel: defaultAuditDraft.claimedModel,
  requestModel: defaultAuditDraft.requestModel,
  messages: [],
};

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function extractText(message: ChatRunResult["response"]["adapted"]["message"]): string {
  if (!message || !Array.isArray(message.content)) {
    return "";
  }

  return message.content
    .map((block) => (typeof block?.text === "string" ? block.text : ""))
    .filter(Boolean)
    .join("\n");
}

function loadState(): ChatState {
  if (typeof window === "undefined") {
    return defaultState;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return defaultState;
    }

    const parsed = JSON.parse(raw) as Partial<ChatState>;
    return {
      endpoint: typeof parsed.endpoint === "string" ? parsed.endpoint : defaultState.endpoint,
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : defaultState.apiKey,
      claimedModel: typeof parsed.claimedModel === "string" ? parsed.claimedModel : defaultState.claimedModel,
      requestModel: typeof parsed.requestModel === "string" ? parsed.requestModel : defaultState.requestModel,
      messages: Array.isArray(parsed.messages)
        ? parsed.messages.filter(
            (item): item is ChatMessage =>
              !!item && (item.role === "user" || item.role === "assistant") && typeof item.content === "string",
          )
        : defaultState.messages,
    };
  } catch {
    return defaultState;
  }
}

export default function StudioPage() {
  const [state, setState] = useState<ChatState>(() => loadState());
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const canSend = useMemo(
    () => Boolean(state.endpoint.trim() && state.apiKey.trim() && draft.trim() && !isSending),
    [draft, isSending, state.apiKey, state.endpoint],
  );

  function updateConfig(field: keyof Omit<ChatState, "messages">, value: string) {
    setState((current) => ({ ...current, [field]: value }));
  }

  function clearConversation() {
    setState((current) => ({ ...current, messages: [] }));
    setDraft("");
    setError(null);
  }

  async function sendMessage() {
    if (!canSend) {
      return;
    }

    const userMessage: ChatMessage = { id: createId(), role: "user", content: draft.trim() };
    const nextMessages = [...state.messages, userMessage];
    setState((current) => ({ ...current, messages: nextMessages }));
    setDraft("");
    setIsSending(true);
    setError(null);

    try {
      const response = await fetch("/api/audits", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          endpoint: state.endpoint,
          apiKey: state.apiKey,
          claimedModel: state.claimedModel,
          requestModel: state.requestModel,
          prompt: userMessage.content,
          probeMode: "claude-code",
          messages: nextMessages.map((message) => ({
            role: message.role,
            content: [{ type: "text", text: message.content }],
          })),
        }),
      });

      const json = (await response.json()) as ChatRunResult | { error: string };
      if (!response.ok) {
        setError("error" in json ? json.error : "请求失败");
        return;
      }

      const assistantText = extractText((json as ChatRunResult).response.adapted.message);
      setState((current) => ({
        ...current,
        messages: [
          ...current.messages,
          {
            id: createId(),
            role: "assistant",
            content: assistantText || "(空响应)",
          },
        ],
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="pageStack studioPage">
      <section className="panel pageIntro studioHero">
        <div>
          <p className="kicker">多轮对话</p>
          <h1>把上行请求放进一个可持续对话里。</h1>
          <p className="lede shortLede">
            这不是演示卡片，而是一个会把每轮消息保存在本地、并继续向上游推进的对话工作台。
          </p>
        </div>
        <div className="statusBadgeRow">
          <span className="statusBadge">本地持久化</span>
          <span className="statusBadge">多轮上下文</span>
          <span className="statusBadge">可刷新恢复</span>
        </div>
      </section>

      <section className="detailGrid studioLayout">
        <aside className="panel stackedPanel studioConfigPanel">
          <div className="sectionHeading">
            <p className="kicker">对话配置</p>
            <h2>目标端点与模型</h2>
          </div>

          <div className="fieldGrid studioFields">
            <label className="fieldGroup fieldGroupWide">
              <span>中转接口 URL</span>
              <input value={state.endpoint} onChange={(event) => updateConfig("endpoint", event.target.value)} />
            </label>
            <label className="fieldGroup">
              <span>声明模型</span>
              <input value={state.claimedModel} onChange={(event) => updateConfig("claimedModel", event.target.value)} />
            </label>
            <label className="fieldGroup">
              <span>请求 model 字段</span>
              <input value={state.requestModel} onChange={(event) => updateConfig("requestModel", event.target.value)} />
            </label>
            <label className="fieldGroup fieldGroupWide">
              <span>API Key / Bearer Token</span>
              <input
                type="password"
                value={state.apiKey}
                onChange={(event) => updateConfig("apiKey", event.target.value)}
                placeholder="sk-ant-... 或 Bearer token"
              />
            </label>
          </div>

          <div className="studioActions">
            <button type="button" className="primaryAction buttonReset" onClick={sendMessage} disabled={!canSend}>
              {isSending ? "发送中..." : "发送消息"}
            </button>
            <button type="button" className="secondaryAction buttonReset" onClick={clearConversation}>
              清空对话
            </button>
          </div>

          <div className="studioNotes">
            <p className="fieldLabel">提示</p>
            <p>刷新页面后会恢复上一次会话。每轮都会把完整消息继续发给上游。</p>
          </div>
        </aside>

        <section className="panel stackedPanel chatPanel">
          <div className="sectionHeading chatHeader">
            <div>
              <p className="kicker">对话内容</p>
              <h2>持续推进的多轮会话</h2>
            </div>
            <span className="statusBadge">{state.messages.length} 轮</span>
          </div>

          <div className="chatThread">
            {state.messages.length === 0 ? (
              <div className="emptyChat">
                <p>先发一条消息开始。</p>
                <p>例如：请只用一句话总结你现在能看到的约束。</p>
              </div>
            ) : (
              state.messages.map((message) => (
                <article key={message.id} className={`chatBubble chatBubble${message.role}`}>
                  <span>{message.role === "user" ? "你" : "回复"}</span>
                  <p>{message.content}</p>
                </article>
              ))
            )}
          </div>

          <div className="composer">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={4}
              placeholder="输入一轮消息，然后继续下一轮"
            />
            <div className="composerRow">
              <span className="statusBadge">自动保存到本地</span>
              <button type="button" className="primaryAction buttonReset" onClick={sendMessage} disabled={!canSend}>
                送出这一轮
              </button>
            </div>
            {error ? <p className="errorText">{error}</p> : null}
          </div>
        </section>
      </section>
    </div>
  );
}
