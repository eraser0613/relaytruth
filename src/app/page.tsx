import Link from "next/link";

const pillars = [
  {
    title: "签名漂移检测",
    description: "通过高区分度行为指纹，发现中转站是否把高价模型偷偷换成更便宜的近似模型。",
  },
  {
    title: "证据优先，不靠感觉",
    description: "每个结论都附带探针轨迹、异常摘要和置信区间，能经得起采购与技术复核。",
  },
  {
    title: "可重复验证",
    description: "同一套检测可以反复回放，并保留历史快照，证明某个端点何时在标签背后发生了变化。",
  },
];

const evidenceLanes = [
  ["响应封装", "工具调用与返回结构更像另一家模型供应商的接口习惯。"],
  ["拒答风格", "安全拒答话术与声明模型的参考基线不一致。"],
  ["上下文保持", "长上下文中的记忆衰减早于该模型档位的预期表现。"],
  ["一致性回放", "多轮重复采样持续聚类到同一套替代模型指纹。"],
];

const workflow = [
  "填写中转接口地址、声明模型和探针方案。",
  "对目标端点回放一组取证级探针，并提取归一化轨迹。",
  "与可信参考快照比对，生成最终审计结论与证据包。",
];

export default function Home() {
  return (
    <div className="pageStack">
      <section className="heroGrid">
        <div className="panel heroPanel heroCopy">
          <p className="kicker">取证级模型验真</p>
          <h1>审计中转站背后的真实模型，而不是它写在外面的标签。</h1>
          <p className="lede">
            RelayTruth 是一个面向 AI 中转站与代理接口的真实性验证层。它通过测试行为风格、格式特征、
            长上下文表现与证据轨迹，判断某个端点是否真的在提供其声称的模型。
          </p>
          <div className="actionRow">
            <Link href="/audits/new" className="primaryAction">
              发起新检测
            </Link>
            <Link href="/reports/demo" className="secondaryAction">
              查看示例报告
            </Link>
          </div>
          <div className="signalStrip">
            <div>
              <span>声明模型</span>
              <strong>claude-sonnet-4-6</strong>
            </div>
            <div>
              <span>观测模型</span>
              <strong>gpt-4.1-mini</strong>
            </div>
            <div>
              <span>结论</span>
              <strong>高度疑似不一致</strong>
            </div>
          </div>
        </div>

        <aside className="panel evidencePanel">
          <div className="panelTopline">
            <span className="statusDot" />
            实时样例结论
          </div>
          <div className="scoreDial">
            <span>82%</span>
            <small>高置信不一致</small>
          </div>
          <div className="verdictBlock">
            <div>
              <span className="fieldLabel">声明模型</span>
              <strong>claude-sonnet-4-6</strong>
            </div>
            <div>
              <span className="fieldLabel">疑似实际模型</span>
              <strong>gpt-4.1-mini</strong>
            </div>
          </div>
          <ul className="evidenceList compactList">
            <li>
              <span>工具封装</span>
              <strong>观察到更接近 OpenAI 风格的函数调用负载</strong>
            </li>
            <li>
              <span>安全行为</span>
              <strong>拒答节奏与 Claude 系列基线存在偏差</strong>
            </li>
            <li>
              <span>上下文保持</span>
              <strong>记忆衰减早于声明档位的预期区间</strong>
            </li>
          </ul>
        </aside>
      </section>

      <section className="sectionGrid">
        {pillars.map((pillar, index) => (
          <article key={pillar.title} className="panel featureCard">
            <p className="cardIndex">0{index + 1}</p>
            <h2>{pillar.title}</h2>
            <p>{pillar.description}</p>
          </article>
        ))}
      </section>

      <section className="detailGrid">
        <article className="panel stackedPanel">
          <div className="sectionHeading">
            <p className="kicker">证据通道</p>
            <h2>RelayTruth 实际检测什么</h2>
          </div>
          <div className="laneTable">
            {evidenceLanes.map(([label, copy]) => (
              <div key={label} className="laneRow">
                <span>{label}</span>
                <p>{copy}</p>
              </div>
            ))}
          </div>
        </article>

        <article className="panel stackedPanel accentPanel">
          <div className="sectionHeading">
            <p className="kicker">检测流程</p>
            <h2>从声明到结论，只需要三步</h2>
          </div>
          <ol className="timelineList">
            {workflow.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <Link href="/audits/new" className="ghostAction">
            配置下一次检测
          </Link>
        </article>
      </section>

      <section className="panel calloutPanel">
        <div>
          <p className="kicker">为审慎决策而生</p>
          <h2>当你需要的不只是“看起来像 Claude”时，它才真正有用。</h2>
        </div>
        <p>
          当你要采购中转服务、验证自己的路由栈，或怀疑某个供应商悄悄更换了端点背后的模型时，
          RelayTruth 能给你更可落地的证据。
        </p>
      </section>
    </div>
  );
}
