import Link from "next/link";
import { buildDemoReport } from "@/lib/mock-data";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function getFirst(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const strengthLabelMap = {
  High: "高",
  Medium: "中",
  Watch: "关注",
} as const;

export default async function DemoReportPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;

  const report = buildDemoReport({
    endpoint: getFirst(params.endpoint),
    claimedModel: getFirst(params.claimedModel),
    apiStyle: getFirst(params.apiStyle),
    preset: getFirst(params.preset),
    sampleCount: getFirst(params.sampleCount) ? Number(getFirst(params.sampleCount)) : undefined,
    notes: getFirst(params.notes),
  });

  const confidencePercent = Math.round(report.confidence * 100);
  const mismatch = report.claimedModel.trim().toLowerCase() !== report.likelyActualModel.trim().toLowerCase();

  return (
    <div className="pageStack">
      <section className="panel reportHero">
        <div>
          <p className="kicker">检测报告</p>
          <h1>{report.verdict}</h1>
          <p className="lede shortLede">{report.summary}</p>
        </div>

        <div className="scoreSummary">
          <div className="scoreDial largeDial">
            <span>{confidencePercent}%</span>
            <small>{report.confidenceLabel}</small>
          </div>
          <div className="statusBadgeRow">
            <span className={`statusBadge ${mismatch ? "statusWarn" : "statusPass"}`}>
              {mismatch ? "声明模型与观测模型不一致" : "声明模型与观测模型一致"}
            </span>
            <span className="statusBadge">报告 ID {report.id}</span>
          </div>
        </div>
      </section>

      <section className="reportGrid">
        <article className="panel stackedPanel">
          <div className="comparisonGrid">
            <div>
              <span className="fieldLabel">中转接口</span>
              <strong className="monoLine">{report.endpoint}</strong>
            </div>
            <div>
              <span className="fieldLabel">声明模型</span>
              <strong>{report.claimedModel}</strong>
            </div>
            <div>
              <span className="fieldLabel">疑似实际模型</span>
              <strong>{report.likelyActualModel}</strong>
            </div>
          </div>

          <div className="signalGrid">
            {report.signals.map((signal) => (
              <div key={signal.label} className="signalCard">
                <span>{signal.label}</span>
                <strong>{signal.value}</strong>
              </div>
            ))}
          </div>
        </article>

        <article className="panel stackedPanel accentPanel">
          <div className="sectionHeading">
            <p className="kicker">关键异常</p>
            <h2>为什么会得到这个结论</h2>
          </div>
          <ul className="compactList">
            {report.anomalies.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>
      </section>

      <section className="detailGrid">
        <article className="panel stackedPanel">
          <div className="sectionHeading">
            <p className="kicker">证据包</p>
            <h2>探针发现</h2>
          </div>
          <div className="evidenceRows">
            {report.evidence.map((entry) => (
              <div key={entry.title} className="evidenceRow">
                <div>
                  <span className="fieldLabel">{entry.signal}</span>
                  <h3>{entry.title}</h3>
                </div>
                <p>{entry.detail}</p>
                <strong className={`strength strength${entry.strength}`}>{strengthLabelMap[entry.strength]}</strong>
              </div>
            ))}
          </div>
        </article>

        <article className="panel stackedPanel">
          <div className="sectionHeading">
            <p className="kicker">执行时间线</p>
            <h2>检测任务阶段</h2>
          </div>
          <div className="timelineRail">
            {report.timeline.map((entry) => (
              <div key={entry.phase} className="timelineEntry">
                <div>
                  <span className="fieldLabel">{entry.duration}</span>
                  <h3>{entry.phase}</h3>
                </div>
                <p>{entry.detail}</p>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="panel stackedPanel">
        <div className="sectionHeading">
          <p className="kicker">覆盖矩阵</p>
          <h2>本次 Claude Code 风格迁移应如何检测</h2>
        </div>
        <div className="evidenceRows">
          {report.coverage.map((probe) => (
            <div key={probe.id} className="evidenceRow">
              <div>
                <span className="fieldLabel">{probe.id}</span>
                <h3>{probe.label}</h3>
              </div>
              <p>{probe.prompt}</p>
              <strong>{probe.expectedSignal}</strong>
            </div>
          ))}
        </div>
      </section>

      <section className="panel calloutPanel reportActions">
        <div>
          <p className="kicker">下一步</p>
          <h2>继续检测新的中转站，或调整当前目标。</h2>
        </div>
        <div className="actionRow">
          <Link href="/audits/new" className="primaryAction">
            再跑一次检测
          </Link>
          <Link href="/" className="secondaryAction">
            返回首页
          </Link>
        </div>
      </section>
    </div>
  );
}
