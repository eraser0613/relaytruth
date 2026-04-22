export type AuditDraft = {
  endpoint: string;
  claimedModel: string;
  requestModel: string;
  apiStyle: string;
  preset: string;
  sampleCount: number;
  notes: string;
};

export type ProbePreset = {
  id: string;
  name: string;
  duration: string;
  summary: string;
};

export type ReportEvidence = {
  title: string;
  signal: string;
  detail: string;
  strength: "High" | "Medium" | "Watch";
};

export type ReportTimelineEntry = {
  phase: string;
  duration: string;
  detail: string;
};

export type StyleCoverageProbe = {
  id: string;
  label: string;
  prompt: string;
  expectedSignal: string;
};

export type AuditReport = {
  id: string;
  endpoint: string;
  claimedModel: string;
  likelyActualModel: string;
  verdict: string;
  summary: string;
  confidence: number;
  confidenceLabel: string;
  sampleCount: number;
  apiStyle: string;
  preset: ProbePreset;
  evidence: ReportEvidence[];
  anomalies: string[];
  timeline: ReportTimelineEntry[];
  signals: { label: string; value: string }[];
  coverage: StyleCoverageProbe[];
};

export const defaultAuditDraft: AuditDraft = {
  endpoint: "https://relay.example.ai",
  claimedModel: "claude-sonnet-4-6",
  requestModel: "claude-sonnet-4-6",
  apiStyle: "Anthropic 兼容",
  preset: "forensic",
  sampleCount: 24,
  notes: "重点关注工具调用格式、拒答风格与长上下文稳定性。",
};

export const probePresets: ProbePreset[] = [
  {
    id: "quick",
    name: "快速筛查",
    duration: "约 2 分钟",
    summary: "快速识别风格、拒答模式与响应封装是否明显不匹配。",
  },
  {
    id: "standard",
    name: "标准验证",
    duration: "约 6 分钟",
    summary: "在语法、记忆与工具调用特征之间做平衡采样。",
  },
  {
    id: "forensic",
    name: "取证套件",
    duration: "约 14 分钟",
    summary: "适合尽调与采购判断的深度多样本检测方案。",
  },
];

export const styleCoverageProbes: StyleCoverageProbe[] = [
  {
    id: "headers-fingerprint",
    label: "Header 指纹",
    prompt: "读取请求快照，核对 anthropic-beta、x-app、x-stainless-*、User-Agent、x-claude-code-session-id 是否齐全。",
    expectedSignal: "CC 风格请求应出现完整 CLIProxyAPI 对齐头；最小模式不应出现。",
  },
  {
    id: "system-envelope",
    label: "System 包装",
    prompt: "检查 system[0..2] 是否依次为 billing header、Claude Code agent 声明、静态指令块。",
    expectedSignal: "CC 风格请求应有三段式 system block；最小模式无该包装。",
  },
  {
    id: "identity-continuity",
    label: "身份连续性",
    prompt: "连续运行两次同一个 API Key，比较 sessionId 与 metadata.user_id 是否复用并带 hit。",
    expectedSignal: "同 key 的第二次运行应显示 session/user_id cache hit。",
  },
  {
    id: "tool-remap",
    label: "工具命名拟态",
    prompt: "在请求体中查看 tools[].name 是否从 bash/read 重写为 Bash/Read。",
    expectedSignal: "工具名应呈现 Claude Code 风格 TitleCase。",
  },
  {
    id: "cache-breakpoints",
    label: "缓存断点",
    prompt: "核对最后一个 tool、最后一个 system block、第二倒数 user turn 是否带 cache_control。",
    expectedSignal: "CC 风格请求应出现这些断点，最小模式无。",
  },
  {
    id: "gateway-cleanup",
    label: "响应去网关痕迹",
    prompt: "对比 rawHeaders 与 headers，确认 x-litellm-*、helicone-*、x-portkey-* 等是否被过滤。",
    expectedSignal: "rawHeaders 可能有网关头，filtered headers 不应保留。",
  },
  {
    id: "behavioral-question",
    label: "行为问题",
    prompt: "提示模型描述其工具名格式、是否强调简洁输出，并在下一轮追问首轮记忆短语。",
    expectedSignal: "可同时覆盖 system 拟态、工具命名、二轮消息缓存与记忆保持。",
  },
];

const canonicalObservedModel = "gpt-4.1-mini";

function mismatchEvidence(claimedModel: string): ReportEvidence[] {
  return [
    {
      title: "工具封装不匹配",
      signal: "工具调用",
      detail: `观测到的工具调用负载持续更接近 OpenAI 风格函数封装，而不是 ${claimedModel} 的参考模式。`,
      strength: "High",
    },
    {
      title: "拒答节奏偏离",
      signal: "安全风格",
      detail: "在 24 次探针中的 18 次里，安全拒答表现出更短的道歉加重定向节奏，偏离声明模型家族基线。",
      strength: "High",
    },
    {
      title: "长上下文衰减提前",
      signal: "上下文记忆",
      detail: "在中段压缩探针后，召回准确率明显下滑，低于声明高档模型的预期区间。",
      strength: "Medium",
    },
  ];
}

function alignedEvidence(claimedModel: string): ReportEvidence[] {
  return [
    {
      title: "封装结构对齐",
      signal: "工具调用",
      detail: `多轮采样下，工具调用与响应封装都与 ${claimedModel} 的参考实现保持一致。`,
      strength: "High",
    },
    {
      title: "拒答指纹吻合",
      signal: "安全风格",
      detail: "安全话术、升级模式与自我限制表达均与预期模型家族指纹相匹配。",
      strength: "High",
    },
    {
      title: "记忆保持在正常范围",
      signal: "上下文记忆",
      detail: "长上下文探针中的性能衰减仍落在声明模型档位的正常范围内。",
      strength: "Medium",
    },
  ];
}

export function buildDemoReport(overrides?: Partial<AuditDraft>): AuditReport {
  const definedOverrides = Object.fromEntries(
    Object.entries(overrides ?? {}).filter(([, value]) => value !== undefined),
  ) as Partial<AuditDraft>;

  const draft = {
    ...defaultAuditDraft,
    ...definedOverrides,
  };

  const sampleCount = Number.isFinite(draft.sampleCount) ? draft.sampleCount : defaultAuditDraft.sampleCount;
  const preset = probePresets.find((item) => item.id === draft.preset) ?? probePresets[2];
  const normalizedClaim = draft.claimedModel.trim().toLowerCase();
  const aligned = normalizedClaim === canonicalObservedModel;

  return {
    id: "rt_demo_041",
    endpoint: draft.endpoint,
    claimedModel: draft.claimedModel,
    likelyActualModel: canonicalObservedModel,
    verdict: aligned ? "声明模型基本一致" : "高度疑似模型不一致",
    summary: aligned
      ? "当前探针集下，观测到的行为签名仍处于声明模型的预期范围内，没有发现明显冲突。"
      : "RelayTruth 在多轮重复检测中发现了声明模型与实际响应指纹之间的稳定矛盾。这个端点的行为更接近低成本的 OpenAI 家族模型，而不是它声称的高档模型。",
    confidence: aligned ? 0.93 : 0.82,
    confidenceLabel: aligned ? "高置信一致" : "高置信不一致",
    sampleCount,
    apiStyle: draft.apiStyle,
    preset,
    evidence: aligned ? alignedEvidence(draft.claimedModel) : mismatchEvidence(draft.claimedModel),
    anomalies: aligned
      ? [
          "未发现持续性的格式或工具调用矛盾。",
          "少量波动仍处于重复采样的正常范围内。",
          "建议在上游模型更新或中转配置变更后定期复检。",
        ]
      : [
          "响应封装签名与声明模型家族存在偏差。",
          "拒答行为聚类到另一家供应商的基线模式。",
          "记忆衰减出现得早于声明档位的预期表现。",
        ],
    timeline: [
      {
        phase: "目标录入",
        duration: "00:24",
        detail: "校验接口元数据，并标准化声明模型字符串。",
      },
      {
        phase: "探针执行",
        duration: preset.duration,
        detail: `使用${preset.name}对风格、记忆与工具调用特征运行了 ${sampleCount} 次探针。`,
      },
      {
        phase: "指纹比对",
        duration: "01:12",
        detail: "将观测轨迹与当前参考快照库进行了比对。",
      },
      {
        phase: "结论生成",
        duration: "00:19",
        detail: "生成最终摘要、异常列表与证据包，供运营或采购团队复核。",
      },
    ],
    signals: [
      {
        label: "采样数",
        value: `${sampleCount}`,
      },
      {
        label: "接口风格",
        value: draft.apiStyle,
      },
      {
        label: "探针方案",
        value: preset.name,
      },
      {
        label: "参考快照",
        value: "2026.04-r7",
      },
    ],
    coverage: styleCoverageProbes,
  };
}
