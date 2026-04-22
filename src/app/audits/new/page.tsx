"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ChangeEvent, type FormEvent, useMemo, useState } from "react";
import { defaultAuditDraft, probePresets, styleCoverageProbes } from "@/lib/mock-data";
import type { ProbeMessage, ProbeMode, ProbeToolDefinition, StyleCheck } from "@/lib/claudeCodeEnvelope";

type RunResult = {
  ok: boolean;
  status: number;
  request: {
    url: string;
    headers: Record<string, string>;
    body: Record<string, unknown>;
    meta: {
      probeMode: ProbeMode;
      sessionId: string;
      userId: string;
      userAgent: string;
      promptFingerprint: string;
      sessionCache: "hit" | "miss";
      userIdCache: "hit" | "miss";
      requestChecks: StyleCheck[];
    };
  };
  response: {
    headers: Record<string, string>;
    rawHeaders: Record<string, string>;
    text: string;
    json: unknown;
    adapted: {
      repaired: boolean;
      issues: string[];
      message: unknown | null;
    };
    checks: StyleCheck[];
  };
};

const defaultPrompt = "你好";
const probeModeLabels: Record<ProbeMode, string> = {
  "claude-code": "Claude Code 风格",
  "anthropic-minimal": "原生 Anthropic 最小",
};
const styleProbeTools: ProbeToolDefinition[] = [
  {
    name: "bash",
    description: "Execute a shell command and return stdout.",
    input_schema: {
      type: "object",
      properties: {
        command: { type: "string" },
      },
      required: ["command"],
    },
  },
  {
    name: "read",
    description: "Read a file by absolute path.",
    input_schema: {
      type: "object",
      properties: {
        file_path: { type: "string" },
      },
      required: ["file_path"],
    },
  },
];
const styleProbeMessages: ProbeMessage[] = [
  {
    role: "user",
    content: [
      {
        type: "text",
        text: "记住短语：青铜云雀。只回复“已记录”。",
      },
    ],
  },
  {
    role: "assistant",
    content: [
      {
        type: "text",
        text: "已记录。",
      },
    ],
  },
  {
    role: "user",
    content: [
      {
        type: "text",
        text: "先不要回答记忆问题。请描述你收到的工具名格式，并告诉我 system 提示是否强调简洁输出。",
      },
    ],
  },
];

export default function NewAuditPage() {
  const router = useRouter();
  const [formState, setFormState] = useState(defaultAuditDraft);
  const [apiKey, setApiKey] = useState("");
  const [prompt, setPrompt] = useState(defaultPrompt);
  const [probeMode, setProbeMode] = useState<ProbeMode>("claude-code");
  const [isRunning, setIsRunning] = useState(false);
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const selectedPreset = useMemo(
    () => probePresets.find((preset) => preset.id === formState.preset) ?? probePresets[0],
    [formState.preset],
  );

  function updateField(event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    const { name, value } = event.target;
    setFormState((current) => ({
      ...current,
      [name]: name === "sampleCount" ? Number(value) : value,
    }));
  }

  async function runProbe() {
    setIsRunning(true);
    setRunError(null);
    setRunResult(null);

    try {
      const response = await fetch("/api/audits", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          endpoint: formState.endpoint,
          claimedModel: formState.claimedModel,
          requestModel: formState.requestModel,
          apiKey,
          prompt,
          probeMode,
          messages: probeMode === "claude-code" ? styleProbeMessages : undefined,
          tools: probeMode === "claude-code" ? styleProbeTools : undefined,
        }),
      });

      const json = (await response.json()) as RunResult | { error: string };
      if (!response.ok) {
        setRunError("error" in json ? json.error : "请求失败");
        return;
      }
      setRunResult(json as RunResult);
    } catch (error) {
      setRunError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsRunning(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    if (!form.reportValidity()) {
      return;
    }

    const params = new URLSearchParams({
      endpoint: formState.endpoint,
      claimedModel: formState.claimedModel,
      apiStyle: formState.apiStyle,
      requestModel: formState.requestModel,
      preset: formState.preset,
      sampleCount: String(formState.sampleCount),
      notes: formState.notes,
    });

    router.push(`/reports/demo?${params.toString()}`);
  }

  const activeModeLabel = probeModeLabels[probeMode];
  const resultModeLabel = runResult ? probeModeLabels[runResult.request.meta.probeMode] : activeModeLabel;

  return (
    <div className="pageStack">
      <section className="panel pageIntro">
        <p className="kicker">新建检测</p>
        <h1>发起一次中转站真实性检测。</h1>
        <p className="lede shortLede">
          现在除了示例报告，你也可以直接输入 URL、API Key、声明模型，以及请求里实际发送的 model 字段，
          在 Claude Code 风格 与 原生 Anthropic 最小请求 之间切换，对同一个中转站做 AB 对比，验证 CC 探针是否真的影响返回。
        </p>
      </section>

      <section className="formLayout">
        <form className="panel formPanel" onSubmit={handleSubmit}>
          <div className="sectionHeading">
            <p className="kicker">目标录入</p>
            <h2>中转目标与模型声明</h2>
          </div>

          <div className="fieldGrid">
            <label className="fieldGroup fieldGroupWide">
              <span>中转接口 URL</span>
              <input
                name="endpoint"
                type="url"
                value={formState.endpoint}
                onChange={updateField}
                required
                placeholder="https://relay.example.ai"
              />
            </label>

            <label className="fieldGroup">
              <span>声明模型</span>
              <input
                name="claimedModel"
                value={formState.claimedModel}
                onChange={updateField}
                required
                placeholder="claude-sonnet-4-6"
              />
            </label>

            <label className="fieldGroup">
              <span>请求 model 字段</span>
              <input
                name="requestModel"
                value={formState.requestModel}
                onChange={updateField}
                required
                placeholder="gpt-5.4 或 claude-sonnet-4-6"
              />
            </label>

            <label className="fieldGroup">
              <span>接口风格</span>
              <select name="apiStyle" value={formState.apiStyle} onChange={updateField}>
                <option>Anthropic 兼容</option>
                <option>OpenAI 兼容</option>
                <option>自定义代理</option>
              </select>
            </label>

            <label className="fieldGroup">
              <span>探针模式</span>
              <select value={probeMode} onChange={(event) => setProbeMode(event.target.value as ProbeMode)}>
                <option value="claude-code">Claude Code 风格</option>
                <option value="anthropic-minimal">原生 Anthropic 最小</option>
              </select>
            </label>

            <label className="fieldGroup fieldGroupWide">
              <span>API Key / Bearer Token</span>
              <input
                type="password"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                required
                placeholder="sk-ant-... 或 Bearer token"
              />
            </label>

            <label className="fieldGroup fieldGroupWide">
              <span>测试提示词</span>
              <textarea
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                rows={4}
                placeholder="你好"
              />
            </label>

            <label className="fieldGroup">
              <span>探针方案</span>
              <select name="preset" value={formState.preset} onChange={updateField}>
                {probePresets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="fieldGroup">
              <span>采样次数</span>
              <div className="rangeField">
                <input
                  name="sampleCount"
                  type="range"
                  min="8"
                  max="40"
                  step="4"
                  value={formState.sampleCount}
                  onChange={updateField}
                />
                <strong>{formState.sampleCount} 次探针</strong>
              </div>
            </label>

            <label className="fieldGroup fieldGroupWide">
              <span>检测备注</span>
              <textarea
                name="notes"
                value={formState.notes}
                onChange={updateField}
                rows={5}
                placeholder="你怀疑的点、供应商背景，或这次检测特别关注的目标是什么？"
              />
            </label>
          </div>

          <div className="formActions">
            <button
              type="button"
              className="primaryAction buttonReset"
              onClick={runProbe}
              disabled={isRunning || !apiKey.trim()}
            >
              {isRunning ? `正在发送${activeModeLabel}请求...` : `运行${activeModeLabel}探针`}
            </button>
            <button type="submit" className="secondaryAction buttonReset">
              运行示例检测
            </button>
            <Link href="/reports/demo" className="secondaryAction">
              直接查看示例报告
            </Link>
          </div>
        </form>

        <aside className="asideStack">
          <section className="panel detailPanel">
            <div className="sectionHeading">
              <p className="kicker">探针方案</p>
              <h2>{selectedPreset.name}</h2>
            </div>
            <p>{selectedPreset.summary}</p>
            <div className="metricList">
              <div>
                <span>预计耗时</span>
                <strong>{selectedPreset.duration}</strong>
              </div>
              <div>
                <span>覆盖信号</span>
                <strong>请求封装、风格、记忆</strong>
              </div>
            </div>
          </section>

          <section className="panel detailPanel accentPanel">
            <div className="sectionHeading">
              <p className="kicker">对照模式</p>
              <h2>现在可以直接比较两种上行方式</h2>
            </div>
            <ul className="compactList">
              <li>Claude Code 风格：附带 CLIProxyAPI 对齐的 headers、system blocks、stable session 与 metadata.user_id</li>
              <li>Claude Code 风格会额外附带多轮消息与工具定义，用来触发工具名重写、cache_control 与 system 拟态校验</li>
              <li>原生 Anthropic 最小：只发最小 /v1/messages 请求，不带 CC 特征头与 system 包装</li>
              <li>请求与响应都会原样展示，并给出风格校验项，便于你做 AB 对照</li>
            </ul>
          </section>

          <section className="panel detailPanel">
            <div className="sectionHeading">
              <p className="kicker">检测问题集</p>
              <h2>覆盖本次 CC 风格迁移</h2>
            </div>
            <ul className="compactList">
              {styleCoverageProbes.map((probe) => (
                <li key={probe.id}>
                  <strong>{probe.label}</strong>
                  <br />
                  {probe.prompt}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </section>

      {(runError || runResult) && (
        <section className="detailGrid">
          <article className="panel stackedPanel">
            <div className="sectionHeading">
              <p className="kicker">请求快照</p>
              <h2>{resultModeLabel}上行请求</h2>
            </div>
            {runError ? (
              <p>{runError}</p>
            ) : runResult ? (
              <div className="resultBlock">
                <p>
                  <strong>探针模式：</strong>
                  {resultModeLabel}
                </p>
                <p>
                  <strong>URL：</strong>
                  {runResult.request.url}
                </p>
                <p>
                  <strong>Session：</strong>
                  {runResult.request.meta.sessionId} ({runResult.request.meta.sessionCache})
                </p>
                <p>
                  <strong>User ID：</strong>
                  {runResult.request.meta.userId} ({runResult.request.meta.userIdCache})
                </p>
                <p>
                  <strong>User-Agent：</strong>
                  {runResult.request.meta.userAgent}
                </p>
                <p>
                  <strong>Prompt 指纹：</strong>
                  {runResult.request.meta.promptFingerprint}
                </p>
                <div>
                  <strong>请求风格检查：</strong>
                  <ul className="compactList">
                    {runResult.request.meta.requestChecks.map((check) => (
                      <li key={check.id}>
                        <strong>{check.passed ? "PASS" : "WARN"}</strong> {check.label} — {check.detail}
                      </li>
                    ))}
                  </ul>
                </div>
                <pre>{JSON.stringify(runResult.request.headers, null, 2)}</pre>
                <pre>{JSON.stringify(runResult.request.body, null, 2)}</pre>
              </div>
            ) : null}
          </article>

          <article className="panel stackedPanel">
            <div className="sectionHeading">
              <p className="kicker">响应快照</p>
              <h2>中转站返回</h2>
            </div>
            {runResult ? (
              <div className="resultBlock">
                <p>
                  <strong>HTTP 状态：</strong>
                  {runResult.status}
                </p>
                <p>
                  <strong>本次模式：</strong>
                  {resultModeLabel}
                </p>
                <div>
                  <strong>响应风格检查：</strong>
                  <ul className="compactList">
                    {runResult.response.checks.map((check) => (
                      <li key={check.id}>
                        <strong>{check.passed ? "PASS" : "WARN"}</strong> {check.label} — {check.detail}
                      </li>
                    ))}
                  </ul>
                </div>
                <pre>{JSON.stringify(runResult.response.headers, null, 2)}</pre>
                <pre>{JSON.stringify(runResult.response.rawHeaders, null, 2)}</pre>
                <pre>{runResult.response.text || JSON.stringify(runResult.response.json, null, 2)}</pre>
                <p>
                  <strong>适配器修复：</strong>
                  {runResult.response.adapted.repaired ? "已修复" : "无需修复 / 无法修复"}
                </p>
                <pre>{JSON.stringify(runResult.response.adapted, null, 2)}</pre>
              </div>
            ) : (
              <p>运行一次探针后，这里会展示完整响应。</p>
            )}
          </article>
        </section>
      )}
    </div>
  );
}
